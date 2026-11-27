// Logique métier des réservations de cours (étape 6). Côté serveur uniquement.
// Volontairement SANS "use server" : ces fonctions ne sont pas appelables depuis le navigateur.
// Point d'entrée public : l'action `createBooking` (src/server/bookings-actions.ts).
//
// Règles (CLAUDE.md §7) :
// - n° 5 : jamais de surréservation. Toute modification des places d'un créneau verrouille d'abord la ligne
//   du créneau (SELECT … FOR UPDATE), PUIS la réservation : toujours dans cet ordre (pas d'interblocage).
//   bookedCount = nombre de réservations PENDING_PAYMENT + CONFIRMED du créneau (la base refuse bookedCount > capacity).
// - n° 2 : aucun montant n'est lu du navigateur ni stocké ici ; n° 7 : adresse + commune desservie à domicile ;
// - n° 8 : notifications client + entreprise créées PENDING dans la même transaction ; n° 9 : heure d'Abidjan.
import { db } from "@/lib/db";
import { abidjanYear, isoDayToDate } from "@/lib/dates";
import {
  clientBookingConfirmedEmail,
  clientBookingEmail,
  companyBookingConfirmedEmail,
  companyBookingEmail,
} from "@/lib/bookings/emails";
import { BOOKING_REFERENCE_PREFIX, formatBookingReference } from "@/lib/bookings/reference";
import { bookingHoldMinutes, holdExpiry, type BookingStatusValue } from "@/lib/bookings/status";
import { buildBookingSummary } from "@/lib/bookings/summary";
import type { BookingErrorCode, BookingSessionInfo, CreateBookingResult } from "@/lib/bookings/types";
import { isPayableAmount } from "@/lib/payment/amount";
import { isIpSaltMissingInProduction } from "@/lib/quotes/request-guards";
import { bookingRequestSchema } from "@/lib/validation";
import type { Prisma } from "@/generated/prisma/client";
import { companyNotificationEmail } from "./notifications";
import { hashIp } from "./quote-requests";

export type { CreateBookingResult };

/** Anti-spam (mêmes réglages que les devis). */
export const MIN_FILL_MS = 3000;
export const IP_LIMIT = { max: 3, windowMs: 10 * 60 * 1000 };
export const PHONE_LIMIT = { max: 5, windowMs: 24 * 60 * 60 * 1000 };
/** Évite d'inonder une boîte email d'accusés de réception. */
export const EMAIL_LIMIT = { max: 5, windowMs: 24 * 60 * 60 * 1000 };
/** Au-delà de 30 accusés client par heure (pic anormal), l'accusé reste PENDING ; l'entreprise est quand même prévenue. */
export const CLIENT_ACK_HOURLY_CAP = 30;
const CLIENT_ACK_WINDOW_MS = 60 * 60 * 1000;

type Tx = Prisma.TransactionClient;
const TX_OPTIONS = { timeout: 20_000, maxWait: 15_000 } as const;

export type BookingRequestContext = {
  /** IP du client (voir clientIpFromHeaders) ; jamais enregistrée en clair. */
  ip: string | null;
  /** Compte connecté, s'il y en a un. */
  profileId: string | null;
  now?: Date;
  siteUrl?: string;
  /** Durée de blocage d'une place (minutes) ; par défaut BOOKING_HOLD_MINUTES. */
  holdMinutes?: number;
};

type InternalResult = CreateBookingResult & { notificationIds?: string[] };

const MESSAGES = {
  spam: "Votre réservation n'a pas pu être envoyée. Patientez quelques secondes puis réessayez.",
  ipLimit: "Vous avez déjà envoyé plusieurs demandes. Réessayez dans quelques minutes, ou écrivez-nous sur WhatsApp.",
  phoneLimit: "Ce numéro a déjà envoyé plusieurs réservations aujourd'hui. Écrivez-nous sur WhatsApp pour compléter votre demande.",
  emailLimit: "Plusieurs réservations ont déjà été envoyées avec ces coordonnées aujourd'hui. Écrivez-nous sur WhatsApp.",
  full: "Ce créneau est complet. Choisissez un autre créneau, ou écrivez-nous sur WhatsApp.",
  sessionUnavailable: "Ce créneau n'est plus disponible (passé, annulé ou introuvable). Choisissez un autre créneau.",
  courseUnavailable: "Cette formule n'est pas disponible pour le moment. Écrivez-nous sur WhatsApp.",
  duplicate: "Ce numéro a déjà une place réservée sur ce créneau.",
  zone: "Cette commune n'est pas encore desservie pour les cours. Écrivez-nous sur WhatsApp pour trouver une solution.",
  level: "Niveau inconnu : choisissez un niveau de la liste.",
  technical: "Un problème technique a empêché l'envoi. Réessayez dans un instant, ou écrivez-nous sur WhatsApp.",
} as const;

class BookingError extends Error {
  constructor(
    readonly code: BookingErrorCode,
    readonly userMessage: string,
    readonly field?: string,
  ) {
    super(code);
  }
}

function failure(code: BookingErrorCode, message: string, field?: string): InternalResult {
  return { ok: false, code, message, ...(field ? { errors: { [field]: message } } : {}) };
}

/** Erreurs Zod → { champ: premier message }. */
function fieldErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    out[key] ??= issue.message;
  }
  return out;
}

function isUniqueViolation(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: unknown }).code === "P2002";
}

// ─── Verrous et places ──────────────────────────────────────────────────────

type LockedSession = {
  id: string;
  courseTypeId: string;
  capacity: number;
  bookedCount: number;
  status: string;
  startsAt: Date;
  endsAt: Date;
  location: string | null;
  levelId: string | null;
  levelName: string | null;
  zoneId: string | null;
  zoneName: string | null;
};

/** Verrouille la ligne du créneau jusqu'à la fin de la transaction (les autres réservations attendent). */
async function lockSession(tx: Tx, sessionId: string): Promise<LockedSession | null> {
  const rows = await tx.$queryRaw<LockedSession[]>`
    SELECT s."id", s."courseTypeId", s."capacity", s."bookedCount", s."status"::text AS "status",
           s."startsAt", s."endsAt", s."location", s."levelId", l."name" AS "levelName", s."zoneId", z."name" AS "zoneName"
    FROM "course_sessions" s
    LEFT JOIN "levels" l ON l."id" = s."levelId"
    LEFT JOIN "zones" z ON z."id" = s."zoneId"
    WHERE s."id" = ${sessionId}
    FOR UPDATE OF s`;
  return rows[0] ?? null;
}

/** Prend une place si le créneau est encore ouvert, à venir et non complet. Renvoie false sinon (rien n'est modifié). */
async function takeSeat(tx: Tx, sessionId: string, now: Date): Promise<boolean> {
  const updated = await tx.$executeRaw`
    UPDATE "course_sessions" SET "bookedCount" = "bookedCount" + 1, "updatedAt" = now()
    WHERE "id" = ${sessionId} AND "bookedCount" < "capacity" AND "status" = 'SCHEDULED' AND "startsAt" > ${now}`;
  return updated === 1;
}

/**
 * Rend une place au créneau. À appeler dans une transaction où la ligne du créneau est déjà verrouillée,
 * une seule fois par réservation qui quitte PENDING_PAYMENT/CONFIRMED (l'appelant change le statut en même temps).
 * Réutilisable pour l'annulation par l'administration (étape 10).
 */
export async function releaseSeat(tx: Tx, sessionId: string): Promise<void> {
  const updated = await tx.$executeRaw`
    UPDATE "course_sessions" SET "bookedCount" = "bookedCount" - 1, "updatedAt" = now()
    WHERE "id" = ${sessionId} AND "bookedCount" > 0`;
  if (updated !== 1) throw new Error(`[réservations] compteur de places incohérent pour le créneau ${sessionId}`);
}

type LockedBooking = {
  id: string;
  reference: string;
  status: BookingStatusValue;
  sessionId: string | null;
  profileId: string | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
};

/** Verrouille le créneau (s'il y en a un) PUIS la réservation : même ordre que createBooking. */
async function lockBooking(tx: Tx, bookingId: string): Promise<{ booking: LockedBooking; session: LockedSession | null } | null> {
  // sessionId ne change jamais après la création : on peut le lire avant de verrouiller.
  const head = await tx.booking.findUnique({ where: { id: bookingId }, select: { sessionId: true } });
  if (!head) return null;
  const session = head.sessionId ? await lockSession(tx, head.sessionId) : null;
  const rows = await tx.$queryRaw<LockedBooking[]>`
    SELECT "id", "reference", "status"::text AS "status", "sessionId", "profileId", "contactName", "contactPhone", "contactEmail"
    FROM "bookings" WHERE "id" = ${bookingId}
    FOR UPDATE`;
  const booking = rows[0];
  return booking ? { booking, session } : null;
}

/** Référence lisible RS-<année>-<numéro>, incrément atomique (ligne du compteur verrouillée jusqu'à la fin). */
async function nextReference(tx: Tx, year: number): Promise<string> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "reference_counters" ("prefix", "year", "value")
    VALUES (${BOOKING_REFERENCE_PREFIX}, ${year}::int, 1)
    ON CONFLICT ("prefix", "year") DO UPDATE SET "value" = "reference_counters"."value" + 1
    RETURNING "value"`;
  const value = Number(rows[0]?.value);
  if (!Number.isInteger(value) || value < 1) throw new Error("Compteur de référence invalide");
  return formatBookingReference(year, value);
}

// ─── Places bloquées expirées ───────────────────────────────────────────────

/**
 * Passe EXPIRED les réservations PENDING_PAYMENT dont le blocage est échu, et rend leurs places.
 * Atomique et idempotent : chaque place n'est rendue qu'une fois, même si deux appels se croisent.
 * Appelée au début de createBooking et des lectures de créneaux ; exportée pour un futur cron.
 * Renvoie le nombre de réservations expirées.
 */
export async function releaseExpiredHolds(now: Date = new Date()): Promise<number> {
  const candidates = await db.$queryRaw<{ sessionId: string }[]>`
    SELECT DISTINCT "sessionId" FROM "bookings"
    WHERE "status" = 'PENDING_PAYMENT' AND "holdExpiresAt" <= ${now} AND "sessionId" IS NOT NULL`;
  if (candidates.length === 0) return 0;
  const sessionIds = candidates.map((c) => c.sessionId).sort();

  return db.$transaction(async (tx) => {
    // 1. Créneaux d'abord (ordre stable), comme partout ailleurs.
    await tx.$queryRaw`SELECT "id" FROM "course_sessions" WHERE "id" = ANY(${sessionIds}) ORDER BY "id" FOR UPDATE`;
    // 2. Réservations : la condition est réévaluée après les verrous → une réservation déjà traitée est ignorée.
    const expired = await tx.$queryRaw<{ sessionId: string }[]>`
      UPDATE "bookings" SET "status" = 'EXPIRED', "updatedAt" = now()
      WHERE "status" = 'PENDING_PAYMENT' AND "holdExpiresAt" <= ${now} AND "sessionId" = ANY(${sessionIds})
      RETURNING "sessionId"`;
    const perSession = new Map<string, number>();
    for (const e of expired) perSession.set(e.sessionId, (perSession.get(e.sessionId) ?? 0) + 1);
    // 3. Une place rendue par réservation expirée (la base refuse un compteur négatif).
    for (const [sessionId, n] of perSession) {
      await tx.$executeRaw`
        UPDATE "course_sessions" SET "bookedCount" = "bookedCount" - ${n}::int, "updatedAt" = now()
        WHERE "id" = ${sessionId}`;
    }
    return expired.length;
  }, TX_OPTIONS);
}

// ─── Création ───────────────────────────────────────────────────────────────

/**
 * Enregistre une réservation. Ne lève jamais d'exception : renvoie { ok: false, code, … } avec un message en français.
 * Cours en groupe : la place est prise dans une transaction (créneau verrouillé) et bloquée jusqu'à holdExpiresAt.
 * Autres formules : pas de créneau ni de place ; l'entreprise confirme la date avec le client.
 */
export async function submitBookingRequest(input: unknown, ctx: BookingRequestContext): Promise<InternalResult> {
  const now = ctx.now ?? new Date();
  if (isIpSaltMissingInProduction(process.env)) {
    console.error("[réservations] QUOTE_IP_SALT absent en production : réservations refusées. Définir cette variable chez l'hébergeur.");
    return failure("TECHNICAL", MESSAGES.technical);
  }
  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return failure("SPAM", MESSAGES.spam);
    return { ok: false, code: "VALIDATION", errors: fieldErrors(parsed.error.issues) };
  }
  const data = parsed.data;
  const elapsed = now.getTime() - data.startedAt;
  if (elapsed < MIN_FILL_MS || elapsed > 7 * 24 * 60 * 60 * 1000) return failure("SPAM", MESSAGES.spam);

  try {
    await releaseExpiredHolds(now);
  } catch (e) {
    // Sans gravité pour la règle n° 5 : au pire, une place échue n'est pas encore rendue (créneau vu plein).
    console.error("[réservations] libération des places échues impossible :", e instanceof Error ? e.message : e);
  }

  const ipHash = hashIp(ctx.ip);
  const isGroup = data.kind === "collectif";

  try {
    const [courseType, level, zone] = await Promise.all([
      db.courseType.findUnique({ where: { slug: data.kind }, select: { id: true, isActive: true, isGroup: true, requiresAddress: true } }),
      data.levelSlug ? db.level.findUnique({ where: { slug: data.levelSlug }, select: { id: true, name: true } }) : null,
      data.zoneSlug ? db.zone.findUnique({ where: { slug: data.zoneSlug }, select: { id: true, name: true, isServed: true } }) : null,
    ]);
    if (!courseType || !courseType.isActive) throw new BookingError("UNAVAILABLE", MESSAGES.courseUnavailable, "kind");
    if (courseType.isGroup !== isGroup) {
      console.error(`[réservations] formule « ${data.kind} » incohérente en base (lancer npm run db:seed)`);
      throw new BookingError("TECHNICAL", MESSAGES.technical);
    }
    if (data.levelSlug && !level) throw new BookingError("VALIDATION", MESSAGES.level, "levelSlug");
    if (!isGroup) {
      // Règle n° 7 : la commune doit exister et être desservie ; adresse obligatoire à domicile.
      if (!zone || !zone.isServed) throw new BookingError("ZONE", MESSAGES.zone, "zoneSlug");
      if (courseType.requiresAddress && !data.address) {
        throw new BookingError("VALIDATION", "L'adresse est obligatoire pour un cours à domicile.", "address");
      }
    }

    const holdMinutes = ctx.holdMinutes ?? bookingHoldMinutes();
    const year = abidjanYear(now);

    const created = await db.$transaction(async (tx) => {
      // Verrous courts par IP, téléphone, email (toujours dans cet ordre) : deux envois simultanés ne contournent pas les limites.
      if (ipHash) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`booking:ip:${ipHash}`}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`booking:phone:${data.contactPhone}`}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`booking:email:${data.contactEmail}`}))`;

      if (ipHash) {
        const byIp = await tx.booking.count({ where: { ipHash, createdAt: { gte: new Date(now.getTime() - IP_LIMIT.windowMs) } } });
        if (byIp >= IP_LIMIT.max) throw new BookingError("RATE_LIMIT", MESSAGES.ipLimit);
      }
      const byPhone = await tx.booking.count({
        where: { contactPhone: data.contactPhone, createdAt: { gte: new Date(now.getTime() - PHONE_LIMIT.windowMs) } },
      });
      if (byPhone >= PHONE_LIMIT.max) throw new BookingError("RATE_LIMIT", MESSAGES.phoneLimit);
      const byEmail = await tx.booking.count({
        where: { contactEmail: data.contactEmail, createdAt: { gte: new Date(now.getTime() - EMAIL_LIMIT.windowMs) } },
      });
      if (byEmail >= EMAIL_LIMIT.max) throw new BookingError("RATE_LIMIT", MESSAGES.emailLimit);

      let session: LockedSession | null = null;
      let holdExpiresAt: Date | null = null;
      if (isGroup) {
        // Règle n° 5 : la ligne du créneau est verrouillée jusqu'à la fin de la transaction.
        session = await lockSession(tx, data.sessionId as string);
        if (!session || session.courseTypeId !== courseType.id || session.status !== "SCHEDULED" || session.startsAt <= now) {
          throw new BookingError("UNAVAILABLE", MESSAGES.sessionUnavailable, "sessionId");
        }
        if (session.bookedCount >= session.capacity) throw new BookingError("FULL", MESSAGES.full, "sessionId");
        const already = await tx.booking.count({
          where: { sessionId: session.id, contactPhone: data.contactPhone, status: { in: ["PENDING_PAYMENT", "CONFIRMED"] } },
        });
        if (already > 0) throw new BookingError("DUPLICATE", MESSAGES.duplicate, "contactPhone");
        // Double garde : mise à jour conditionnelle atomique (jamais bookedCount > capacity).
        if (!(await takeSeat(tx, session.id, now))) throw new BookingError("FULL", MESSAGES.full, "sessionId");
        holdExpiresAt = holdExpiry(now, holdMinutes);
      }

      const reference = await nextReference(tx, year);

      // Plafond global des accusés client (compté après le verrou du compteur : comptage exact).
      const recentClientAcks = await tx.notification.count({
        where: {
          channel: "EMAIL",
          createdAt: { gte: new Date(now.getTime() - CLIENT_ACK_WINDOW_MS) },
          AND: [{ meta: { path: ["type"], equals: "booking" } }, { meta: { path: ["audience"], equals: "client" } }],
        },
      });
      const holdClientAck = recentClientAcks >= CLIENT_ACK_HOURLY_CAP;

      const booking = await tx.booking.create({
        data: {
          reference,
          profileId: ctx.profileId,
          sessionId: session?.id ?? null,
          courseTypeId: courseType.id,
          levelId: session?.levelId ?? level?.id ?? null,
          zoneId: isGroup ? (session?.zoneId ?? null) : (zone?.id ?? null),
          contactName: data.contactName,
          contactPhone: data.contactPhone,
          contactEmail: data.contactEmail,
          consentContact: data.consentContact,
          ipHash,
          participantName: data.participantName,
          participantAge: data.participantAge,
          address: isGroup ? null : (data.address ?? null),
          preferredDate: !isGroup && data.preferredDate ? isoDayToDate(data.preferredDate) : null,
          notes: data.notes ?? null,
          // Toujours en attente à la création, quel que soit ce qu'envoie le navigateur.
          status: "PENDING_PAYMENT",
          holdExpiresAt,
        },
        select: { id: true },
      });

      const sessionInfo: BookingSessionInfo | null = session
        ? { startsAt: session.startsAt, endsAt: session.endsAt, zoneName: session.zoneName, location: session.location, levelName: session.levelName }
        : null;
      const summaryCtx = {
        session: sessionInfo,
        levelName: session?.levelName ?? level?.name ?? null,
        zoneName: isGroup ? (session?.zoneName ?? null) : (zone?.name ?? null),
        holdExpiresAt,
      };
      const meta = { type: "booking", id: booking.id, reference };
      const company = companyBookingEmail(data, reference, summaryCtx, ctx.siteUrl);
      const client = clientBookingEmail(data, reference, summaryCtx, { hasAccount: Boolean(ctx.profileId) });
      const companyNotif = await tx.notification.create({
        data: {
          profileId: null,
          channel: "EMAIL",
          recipient: companyNotificationEmail(),
          subject: company.subject,
          body: company.body,
          meta: { ...meta, audience: "company" },
        },
        select: { id: true },
      });
      const clientNotif = await tx.notification.create({
        data: {
          profileId: ctx.profileId,
          channel: "EMAIL",
          recipient: data.contactEmail,
          subject: client.subject,
          body: client.body,
          meta: { ...meta, audience: "client", ...(holdClientAck ? { held: "hourly-cap" } : {}) },
        },
        select: { id: true },
      });
      if (holdClientAck) console.warn(`[réservations] plafond horaire des accusés client atteint : accusé de ${reference} retenu.`);

      return {
        reference,
        holdExpiresAt,
        summaryCtx,
        notificationIds: holdClientAck ? [companyNotif.id] : [companyNotif.id, clientNotif.id],
      };
    }, TX_OPTIONS);

    return {
      ok: true,
      reference: created.reference,
      status: "PENDING_PAYMENT",
      holdExpiresAt: created.holdExpiresAt?.toISOString() ?? null,
      summary: buildBookingSummary(data, created.reference, created.summaryCtx),
      notificationIds: created.notificationIds,
    };
  } catch (e) {
    if (e instanceof BookingError) return failure(e.code, e.userMessage, e.field);
    // Index unique « un téléphone = une place par créneau » : filet de sécurité si deux envois se croisent.
    if (isUniqueViolation(e)) return failure("DUPLICATE", MESSAGES.duplicate, "contactPhone");
    console.error("[réservations] enregistrement impossible :", e instanceof Error ? e.message : e);
    return failure("TECHNICAL", MESSAGES.technical);
  }
}

// ─── Paiement (webhook, étape 8) et annulation ──────────────────────────────

export type BookingTransitionResult =
  | { ok: true; changed: boolean; status: BookingStatusValue; notificationIds: string[] }
  | { ok: false; code: "NOT_FOUND" | "FULL" | "UNAVAILABLE" | "DUPLICATE" | "CANCELLED" };

/**
 * Confirme une réservation après un paiement validé (webhook signé, étape 8 ; ou l'entreprise à l'étape 10).
 * Idempotent : déjà CONFIRMED → aucun changement. PENDING_PAYMENT → CONFIRMED (sa place est encore comptée,
 * même si le blocage vient d'échoir). EXPIRED → CONFIRMED seulement si une place est encore libre (elle est reprise).
 * CANCELLED → refusé. Les notifications de confirmation (client + entreprise) sont créées PENDING :
 * l'appelant les envoie avec deliverNotifications(notificationIds).
 */
export async function confirmBookingPayment(bookingId: string, opts: { now?: Date } = {}): Promise<BookingTransitionResult> {
  const now = opts.now ?? new Date();
  return db.$transaction((tx) => confirmBookingPaymentTx(tx, bookingId, now), TX_OPTIONS);
}

/**
 * Même chose que confirmBookingPayment, dans la transaction de l'appelant (webhook de paiement, étape 8 :
 * la réservation et sa commande passent payées ensemble). Verrouille le créneau puis la réservation.
 */
export async function confirmBookingPaymentTx(tx: Tx, bookingId: string, now: Date): Promise<BookingTransitionResult> {
  const locked = await lockBooking(tx, bookingId);
  if (!locked) return { ok: false, code: "NOT_FOUND" };
  const { booking, session } = locked;
  if (booking.status === "CONFIRMED") return { ok: true, changed: false, status: "CONFIRMED", notificationIds: [] };
  if (booking.status === "CANCELLED") return { ok: false, code: "CANCELLED" };

  if (session) {
    if (session.status !== "SCHEDULED") return { ok: false, code: "UNAVAILABLE" };
    if (booking.status === "EXPIRED") {
      // La place a été rendue : il faut en reprendre une (même contrôle que createBooking).
      const other = await tx.booking.count({
        where: {
          sessionId: session.id,
          contactPhone: booking.contactPhone,
          status: { in: ["PENDING_PAYMENT", "CONFIRMED"] },
          id: { not: booking.id },
        },
      });
      if (other > 0) return { ok: false, code: "DUPLICATE" };
      if (session.startsAt <= now) return { ok: false, code: "UNAVAILABLE" };
      if (!(await takeSeat(tx, session.id, now))) return { ok: false, code: "FULL" };
    }
  }

  await tx.booking.update({ where: { id: booking.id }, data: { status: "CONFIRMED", holdExpiresAt: null } });

  const full = await tx.booking.findUniqueOrThrow({
    where: { id: booking.id },
    select: { courseType: { select: { name: true } } },
  });
  const info = {
    reference: booking.reference,
    contactName: booking.contactName,
    courseName: full.courseType.name,
    session: session
      ? { startsAt: session.startsAt, endsAt: session.endsAt, zoneName: session.zoneName, location: session.location, levelName: session.levelName }
      : null,
  };
  const meta = { type: "booking", id: booking.id, reference: booking.reference, event: "confirmed" };
  const company = companyBookingConfirmedEmail(info);
  const ids: string[] = [];
  const companyNotif = await tx.notification.create({
    data: { profileId: null, channel: "EMAIL", recipient: companyNotificationEmail(), subject: company.subject, body: company.body, meta: { ...meta, audience: "company" } },
    select: { id: true },
  });
  ids.push(companyNotif.id);
  if (booking.contactEmail) {
    const client = clientBookingConfirmedEmail(info);
    const clientNotif = await tx.notification.create({
      data: { profileId: booking.profileId, channel: "EMAIL", recipient: booking.contactEmail, subject: client.subject, body: client.body, meta: { ...meta, audience: "client" } },
      select: { id: true },
    });
    ids.push(clientNotif.id);
  }
  return { ok: true, changed: true, status: "CONFIRMED", notificationIds: ids };
}

/** Termine une réservation (→ CANCELLED) si son statut est dans `from`, en rendant sa place une seule fois. */
async function endBooking(bookingId: string, from: readonly BookingStatusValue[]): Promise<BookingTransitionResult> {
  return db.$transaction(async (tx): Promise<BookingTransitionResult> => {
    const locked = await lockBooking(tx, bookingId);
    if (!locked) return { ok: false, code: "NOT_FOUND" };
    const { booking, session } = locked;
    if (!from.includes(booking.status)) return { ok: true, changed: false, status: booking.status, notificationIds: [] };
    await tx.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", holdExpiresAt: null } });
    if (session) await releaseSeat(tx, session.id);
    return { ok: true, changed: true, status: "CANCELLED", notificationIds: [] };
  }, TX_OPTIONS);
}

/**
 * Paiement échoué ou abandonné (webhook, étape 8) : PENDING_PAYMENT → CANCELLED et place rendue.
 * Idempotent ; une réservation déjà CONFIRMED, EXPIRED ou CANCELLED n'est pas modifiée.
 */
export function failBookingPayment(bookingId: string): Promise<BookingTransitionResult> {
  return endBooking(bookingId, ["PENDING_PAYMENT"]);
}

/** Annulation par l'entreprise (étape 10) : en attente ou confirmée → CANCELLED, place rendue une seule fois. */
export function cancelBooking(bookingId: string): Promise<BookingTransitionResult> {
  return endBooking(bookingId, ["PENDING_PAYMENT", "CONFIRMED"]);
}

// ─── Paiement en ligne (étape 8) : place bloquée pendant le paiement ────────

export type BookingPaymentHold =
  | {
      ok: true;
      bookingId: string;
      reference: string;
      profileId: string | null;
      contactName: string;
      contactPhone: string;
      contactEmail: string | null;
      zoneId: string | null;
      orderId: string | null;
      courseName: string;
      /** Prix de la formule lu en base (entier FCFA). */
      price: number;
      holdExpiresAt: Date;
    }
  | {
      ok: false;
      /**
       * NOT_FOUND : inconnue OU appartient à quelqu'un d'autre ; NOT_PAYABLE : pas un cours en groupe à prix connu ;
       * CONFIRMED : déjà payée ; CANCELLED : annulée ; FULL / UNAVAILABLE / DUPLICATE : la place ne peut pas être reprise.
       */
      code: "NOT_FOUND" | "NOT_PAYABLE" | "CONFIRMED" | "CANCELLED" | "FULL" | "UNAVAILABLE" | "DUPLICATE";
    };

/**
 * Prépare une réservation de cours EN GROUPE au paiement, dans la transaction de l'appelant (règle n° 5).
 * Verrouille le créneau puis la réservation ; `isOwner` est vérifié sur la ligne verrouillée AVANT toute modification.
 * - PENDING_PAYMENT encore bloquée → blocage prolongé jusqu'à `holdUntil` (jamais raccourci) ;
 * - blocage échu (PENDING_PAYMENT échue ou EXPIRED) → la place est d'abord rendue si besoin, puis reprise
 *   seulement s'il en reste une (mêmes contrôles qu'à la création : capacité, créneau à venir, un téléphone = une place).
 * Seuls les cours en groupe (avec créneau) se paient en ligne : les autres formules sont confirmées par l'entreprise.
 */
export async function holdBookingForPayment(
  tx: Tx,
  bookingId: string,
  opts: { now: Date; holdUntil: Date; isOwner: (b: { profileId: string | null }) => boolean },
): Promise<BookingPaymentHold> {
  const { now } = opts;
  const locked = await lockBooking(tx, bookingId);
  if (!locked || !opts.isOwner(locked.booking)) return { ok: false, code: "NOT_FOUND" };
  const { booking, session } = locked;
  if (booking.status === "CONFIRMED") return { ok: false, code: "CONFIRMED" };
  if (booking.status === "CANCELLED") return { ok: false, code: "CANCELLED" };
  if (!session) return { ok: false, code: "NOT_PAYABLE" };

  const details = await tx.booking.findUniqueOrThrow({
    where: { id: booking.id },
    select: { holdExpiresAt: true, orderId: true, zoneId: true, courseType: { select: { name: true, price: true, isGroup: true } } },
  });
  if (!details.courseType.isGroup || !isPayableAmount(details.courseType.price)) return { ok: false, code: "NOT_PAYABLE" };
  if (session.status !== "SCHEDULED" || session.startsAt <= now) return { ok: false, code: "UNAVAILABLE" };

  let status = booking.status;
  if (status === "PENDING_PAYMENT" && (!details.holdExpiresAt || details.holdExpiresAt <= now)) {
    // Blocage échu mais pas encore libéré : on rend la place (comme releaseExpiredHolds) avant de la redemander.
    await tx.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } });
    await releaseSeat(tx, session.id);
    status = "EXPIRED";
  }
  let holdExpiresAt = opts.holdUntil;
  if (status === "EXPIRED") {
    const other = await tx.booking.count({
      where: { sessionId: session.id, contactPhone: booking.contactPhone, status: { in: ["PENDING_PAYMENT", "CONFIRMED"] }, id: { not: booking.id } },
    });
    if (other > 0) return { ok: false, code: "DUPLICATE" };
    if (!(await takeSeat(tx, session.id, now))) return { ok: false, code: "FULL" };
  } else if (details.holdExpiresAt && details.holdExpiresAt > holdExpiresAt) {
    holdExpiresAt = details.holdExpiresAt;
  }
  await tx.booking.update({ where: { id: booking.id }, data: { status: "PENDING_PAYMENT", holdExpiresAt } });

  return {
    ok: true,
    bookingId: booking.id,
    reference: booking.reference,
    profileId: booking.profileId,
    contactName: booking.contactName,
    contactPhone: booking.contactPhone,
    contactEmail: booking.contactEmail,
    zoneId: details.zoneId,
    orderId: details.orderId,
    courseName: details.courseType.name,
    price: details.courseType.price,
    holdExpiresAt,
  };
}

/**
 * Paiement échoué, annulé ou expiré (webhook, étape 8) : PENDING_PAYMENT → EXPIRED et place rendue une seule fois.
 * EXPIRED (et non CANCELLED) : si l'agrégateur confirme finalement un paiement, confirmBookingPayment pourra
 * reprendre la place s'il en reste une. Idempotent ; une réservation confirmée n'est jamais modifiée.
 */
export async function releaseBookingHoldTx(tx: Tx, bookingId: string): Promise<BookingTransitionResult> {
  const locked = await lockBooking(tx, bookingId);
  if (!locked) return { ok: false, code: "NOT_FOUND" };
  const { booking, session } = locked;
  if (booking.status !== "PENDING_PAYMENT") return { ok: true, changed: false, status: booking.status, notificationIds: [] };
  await tx.booking.update({ where: { id: booking.id }, data: { status: "EXPIRED" } });
  if (session) await releaseSeat(tx, session.id);
  return { ok: true, changed: true, status: "EXPIRED", notificationIds: [] };
}

// ─── Rattachement des réservations invitées ─────────────────────────────────

/**
 * Rattache au compte les réservations envoyées sans compte avec la même adresse email (en minuscules),
 * uniquement si l'email du compte est confirmé dans Supabase Auth. Rattache aussi les accusés de ces réservations.
 * Jamais par téléphone. Renvoie le nombre de réservations rattachées.
 */
export async function attachGuestBookingsToProfile(profile: { id: string }): Promise<number> {
  const rows = await db.$queryRaw<{ email: string | null; confirmed: boolean }[]>`
    SELECT "email", ("email_confirmed_at" IS NOT NULL) AS "confirmed"
    FROM auth.users WHERE "id" = ${profile.id}::uuid`;
  const account = rows[0];
  if (!account?.confirmed || !account.email) return 0;
  const email = account.email.trim().toLowerCase();

  return db.$transaction(async (tx) => {
    const attached = await tx.booking.updateManyAndReturn({
      where: { profileId: null, contactEmail: email },
      data: { profileId: profile.id },
      select: { id: true },
    });
    if (attached.length > 0) {
      await tx.notification.updateMany({
        where: {
          profileId: null,
          recipient: email,
          AND: [
            { meta: { path: ["type"], equals: "booking" } },
            { meta: { path: ["audience"], equals: "client" } },
            { OR: attached.map((b) => ({ meta: { path: ["id"], equals: b.id } })) },
          ],
        },
        data: { profileId: profile.id },
      });
    }
    return attached.length;
  });
}
