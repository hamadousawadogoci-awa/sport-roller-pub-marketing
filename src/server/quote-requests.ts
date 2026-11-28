// Logique métier des demandes de devis (étape 5). Côté serveur uniquement.
// Volontairement SANS "use server" : ces fonctions ne sont pas appelables depuis le navigateur.
// Le point d'entrée public est l'action `createQuoteRequest` (src/server/quotes.ts).
//
// Règles : toutes les prestations pub sont sur devis → aucun prix calculé, aucun montant accepté
// du navigateur (le schéma Zod les ignore), aucun paiement à ce stade (CLAUDE.md §7 règles 2 et 3).
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { abidjanYear, isoDayToDate } from "@/lib/dates";
import { isEmailConfigured } from "@/lib/email";
import { generateGuestToken, guestTrackingPath, hashGuestToken } from "@/lib/quotes/guest-token";
import { clientQuoteEmail, companyQuoteEmail } from "@/lib/quotes/emails";
import { isIpSaltMissingInProduction } from "@/lib/quotes/request-guards";
import { buildQuoteSummary, type QuoteSummary } from "@/lib/quotes/summary";
import { quoteRequestSchema } from "@/lib/validation";
import { companyNotificationEmail } from "./notifications";

export const QUOTE_REFERENCE_PREFIX = "DV";
/** Anti-spam : délai minimal entre l'ouverture du formulaire et l'envoi. */
export const MIN_FILL_MS = 3000;
export const IP_LIMIT = { max: 3, windowMs: 10 * 60 * 1000 };
export const PHONE_LIMIT = { max: 5, windowMs: 24 * 60 * 60 * 1000 };
/** Anti-abus : 3 demandes au plus par adresse email destinataire sur 24 h (évite d'inonder une boîte d'accusés). */
export const EMAIL_LIMIT = { max: 3, windowMs: 24 * 60 * 60 * 1000 };
/**
 * Plafond global d'accusés de réception envoyés aux clients, toutes adresses confondues, par heure glissante.
 * Au-delà (pic anormal, probablement des robots), la demande est quand même enregistrée et l'entreprise prévenue,
 * mais l'accusé du client reste en attente (PENDING) : rien n'est envoyé, il pourra être envoyé à la main.
 * 30/h est très au-dessus du volume attendu de demandes réelles pour une entreprise locale.
 */
export const CLIENT_ACK_HOURLY_CAP = 30;
const CLIENT_ACK_WINDOW_MS = 60 * 60 * 1000;

export type CreateQuoteResult =
  | {
      ok: true;
      reference: string;
      summary: QuoteSummary;
      /**
       * Visiteur sans compte uniquement : chemin du suivi par lien secret (/pub/devis/suivi/<jeton>).
       * Donné une seule fois (le jeton n'est pas stocké, seulement son empreinte). Absent pour un client connecté.
       */
      trackingPath?: string;
    }
  | { ok: false; errors?: Record<string, string>; message?: string };

/** Coordonnées préremplies pour un client connecté. */
export type QuotePrefill = { name: string; phone: string; email: string };

type InternalResult = CreateQuoteResult & {
  notificationIds?: string[];
  /**
   * Textes à envoyer à la place de ceux enregistrés (id de notification → texte), gardés en mémoire seulement :
   * l'email du client avec le lien de suivi. Uniquement si l'envoi est possible tout de suite.
   */
  emailOverrides?: Record<string, string>;
};

export type QuoteRequestContext = {
  /** IP du client (voir clientIpFromHeaders) ; jamais enregistrée en clair. */
  ip: string | null;
  /** Compte connecté, s'il y en a un. */
  profileId: string | null;
  now?: Date;
  siteUrl?: string;
};

export const MESSAGES = {
  spam: "Votre demande n'a pas pu être envoyée. Patientez quelques secondes puis réessayez.",
  ipLimit: "Vous avez déjà envoyé plusieurs demandes. Réessayez dans quelques minutes, ou écrivez-nous sur WhatsApp.",
  phoneLimit: "Ce numéro a déjà envoyé plusieurs demandes aujourd'hui. Écrivez-nous sur WhatsApp pour compléter votre demande.",
  // Volontairement vague : ne confirme pas qu'une adresse précise a déjà servi.
  emailLimit: "Plusieurs demandes ont déjà été envoyées avec ces coordonnées aujourd'hui. Écrivez-nous sur WhatsApp pour compléter votre demande.",
  technical: "Un problème technique a empêché l'envoi. Réessayez dans un instant, ou écrivez-nous sur WhatsApp.",
} as const;

export class RateLimitError extends Error {
  constructor(readonly kind: "ipLimit" | "phoneLimit" | "emailLimit") {
    super(kind);
  }
}

/**
 * SHA-256(QUOTE_IP_SALT + IP). Sans sel configuré, on n'enregistre rien (une IP non salée se retrouve facilement).
 * En production, l'absence de sel bloque les demandes en amont (voir submitQuoteRequest).
 */
export function hashIp(ip: string | null): string | null {
  const salt = process.env.QUOTE_IP_SALT;
  if (!ip) return null;
  if (!salt) {
    console.warn("[devis] QUOTE_IP_SALT manquant : limite par adresse IP désactivée (développement uniquement).");
    return null;
  }
  return createHash("sha256").update(salt + ip).digest("hex");
}

/** Erreurs Zod → { champ: premier message } (chemin "zones.0.quartiers.1" pour les champs imbriqués). */
function fieldErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    out[key] ??= issue.message;
  }
  return out;
}

export function formatQuoteReference(year: number, value: number): string {
  return `${QUOTE_REFERENCE_PREFIX}-${year}-${String(value).padStart(4, "0")}`;
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/**
 * Limites anti-abus (IP, téléphone, email), comptées DANS la transaction sous verrous courts : deux envois simultanés
 * ne les contournent pas. Lève RateLimitError. Partagé par le formulaire libre et le devis instantané.
 */
export async function enforceQuoteLimitsTx(tx: Tx, p: { ipHash: string | null; phone: string; email: string; now: Date }): Promise<void> {
  const { ipHash, phone, email, now } = p;
  // Verrous courts par IP, téléphone et email (toujours dans cet ordre, pour éviter tout interblocage).
  if (ipHash) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quote:ip:${ipHash}`}))`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quote:phone:${phone}`}))`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quote:email:${email}`}))`;

  if (ipHash) {
    const byIp = await tx.quote.count({ where: { ipHash, createdAt: { gte: new Date(now.getTime() - IP_LIMIT.windowMs) } } });
    if (byIp >= IP_LIMIT.max) throw new RateLimitError("ipLimit");
  }
  const byPhone = await tx.quote.count({ where: { contactPhone: phone, createdAt: { gte: new Date(now.getTime() - PHONE_LIMIT.windowMs) } } });
  if (byPhone >= PHONE_LIMIT.max) throw new RateLimitError("phoneLimit");
  // contactEmail est enregistré en minuscules (schéma Zod + CHECK en base) : comparaison exacte suffisante.
  const byEmail = await tx.quote.count({ where: { contactEmail: email, createdAt: { gte: new Date(now.getTime() - EMAIL_LIMIT.windowMs) } } });
  if (byEmail >= EMAIL_LIMIT.max) throw new RateLimitError("emailLimit");
}

/** Référence lisible DV-AAAA-NNNN, incrément atomique (ligne du compteur verrouillée jusqu'à la fin de la transaction). */
export async function nextQuoteReferenceTx(tx: Tx, year: number): Promise<string> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "reference_counters" ("prefix", "year", "value")
    VALUES (${QUOTE_REFERENCE_PREFIX}, ${year}::int, 1)
    ON CONFLICT ("prefix", "year") DO UPDATE SET "value" = "reference_counters"."value" + 1
    RETURNING "value"`;
  const value = Number(rows[0]?.value);
  if (!Number.isInteger(value) || value < 1) throw new Error("Compteur de référence invalide");
  return formatQuoteReference(year, value);
}

/**
 * Enregistre une demande de devis. Ne lève jamais d'exception : renvoie { ok: false, … } avec un message en français.
 * Les notifications sont créées PENDING ; leur envoi se fait après (voir deliverNotifications).
 */
export async function submitQuoteRequest(input: unknown, ctx: QuoteRequestContext): Promise<InternalResult> {
  const now = ctx.now ?? new Date();
  // Production sans sel : la limite par IP serait désactivée sans bruit → on refuse (message générique au client).
  if (isIpSaltMissingInProduction(process.env)) {
    console.error("[devis] QUOTE_IP_SALT absent en production : demandes de devis refusées. Définir cette variable chez l'hébergeur.");
    return { ok: false, message: MESSAGES.technical };
  }
  const parsed = quoteRequestSchema.safeParse(input);
  if (!parsed.success) {
    // Piège à robots rempli : réponse volontairement vague.
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: false, message: MESSAGES.spam };
    return { ok: false, errors: fieldErrors(parsed.error.issues) };
  }
  const data = parsed.data;

  // Formulaire rempli trop vite (robot) ou horodatage incohérent.
  const elapsed = now.getTime() - data.startedAt;
  if (elapsed < MIN_FILL_MS || elapsed > 7 * 24 * 60 * 60 * 1000) return { ok: false, message: MESSAGES.spam };

  const ipHash = hashIp(ctx.ip);

  try {
    // Correspondances slug → identifiant en base (les listes viennent de src/content, recopiées par le seed).
    const [service, zones] = await Promise.all([
      data.serviceSlug
        ? db.service.findFirst({ where: { slug: data.serviceSlug, isActive: true }, select: { id: true } })
        : Promise.resolve(null),
      data.zones.length
        ? db.zone.findMany({ where: { slug: { in: data.zones.map((z) => z.commune) } }, select: { id: true, slug: true } })
        : Promise.resolve([]),
    ]);
    if (data.serviceSlug && !service) console.warn(`[devis] prestation absente de la base : ${data.serviceSlug}`);
    const zoneIdBySlug = new Map(zones.map((z) => [z.slug, z.id]));
    const quoteZones = data.zones.map((z) => ({ zoneId: zoneIdBySlug.get(z.commune), quartiers: z.quartiers }));
    if (quoteZones.some((z) => !z.zoneId)) {
      console.error("[devis] commune absente de la base (lancer npm run db:seed)");
      return { ok: false, message: MESSAGES.technical };
    }

    const year = abidjanYear(now);
    // Suivi sans compte : jeton aléatoire pour un visiteur non connecté ; seule son empreinte va en base.
    const guestToken = ctx.profileId ? null : generateGuestToken();

    const created = await db.$transaction(
      async (tx) => {
        await enforceQuoteLimitsTx(tx, { ipHash, phone: data.phone, email: data.email, now });
        const reference = await nextQuoteReferenceTx(tx, year);

        // Plafond global des accusés client. Compté APRÈS le verrou de la ligne du compteur de références :
        // les créations de devis de l'année passent donc une par une ici et le comptage est exact.
        const recentClientAcks = await tx.notification.count({
          where: {
            channel: "EMAIL",
            createdAt: { gte: new Date(now.getTime() - CLIENT_ACK_WINDOW_MS) },
            AND: [{ meta: { path: ["type"], equals: "quote" } }, { meta: { path: ["audience"], equals: "client" } }],
          },
        });
        const holdClientAck = recentClientAcks >= CLIENT_ACK_HOURLY_CAP;

        const quote = await tx.quote.create({
          data: {
            reference,
            profileId: ctx.profileId,
            contactName: data.name,
            contactPhone: data.phone,
            contactEmail: data.email,
            company: data.company ?? null,
            serviceId: service?.id ?? null,
            zoneId: quoteZones[0]?.zoneId ?? null,
            message: data.message,
            options: { serviceSlug: data.serviceSlug ?? null },
            quantity: data.quantity ?? null,
            quantityUnit: data.quantity !== undefined ? (data.quantityUnit ?? null) : null,
            durationValue: data.durationValue ?? null,
            durationUnit: data.durationValue !== undefined ? (data.durationUnit ?? null) : null,
            agentsCount: data.agentsCount ?? null,
            desiredDate: data.desiredDate ? isoDayToDate(data.desiredDate) : null,
            otherLocation: data.otherLocation ?? null,
            source: data.source,
            ipHash,
            consentContact: data.consentContact,
            guestTokenHash: guestToken ? hashGuestToken(guestToken) : null,
            status: "REQUESTED",
            // Aucun montant : pricedAmount / depositAmount restent vides jusqu'au chiffrage par l'entreprise.
            zones: { create: quoteZones.map((z) => ({ zoneId: z.zoneId as string, quartiers: z.quartiers })) },
          },
          select: { id: true, reference: true },
        });

        const meta = { type: "quote", id: quote.id, reference };
        const company = companyQuoteEmail(data, reference, ctx.siteUrl);
        // Texte enregistré : SANS le lien de suivi (le jeton ne doit jamais être stocké).
        const client = clientQuoteEmail(data, reference, undefined, { hasAccount: Boolean(ctx.profileId) });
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
            recipient: data.email,
            subject: client.subject,
            body: client.body,
            // `held` : accusé retenu par le plafond horaire (reste PENDING, à envoyer à la main si besoin).
            meta: { ...meta, audience: "client", ...(holdClientAck ? { held: "hourly-cap" } : {}) },
          },
          select: { id: true },
        });

        if (holdClientAck) console.warn(`[devis] plafond horaire des accusés client atteint : accusé de ${reference} retenu.`);
        return {
          reference,
          // Accusé retenu → seule la notification de l'entreprise part.
          notificationIds: holdClientAck ? [companyNotif.id] : [companyNotif.id, clientNotif.id],
          clientNotificationId: clientNotif.id,
          holdClientAck,
        };
      },
      { timeout: 15_000, maxWait: 10_000 },
    );

    const trackingPath = guestToken ? guestTrackingPath(guestToken) : undefined;
    // Le lien n'entre dans l'email que s'il part maintenant (clé Resend présente) et que l'adresse du site est connue.
    // Sinon la notification reste PENDING sans lien : un envoi ultérieur n'aura pas de lien (jeton non conservé).
    const emailOverrides =
      trackingPath && ctx.siteUrl && isEmailConfigured() && !created.holdClientAck
        ? {
            [created.clientNotificationId]: clientQuoteEmail(
              data,
              created.reference,
              `${ctx.siteUrl.replace(/\/+$/, "")}${trackingPath}`,
            ).body,
          }
        : undefined;

    return {
      ok: true,
      reference: created.reference,
      summary: buildQuoteSummary(data, created.reference),
      trackingPath,
      notificationIds: created.notificationIds,
      emailOverrides,
    };
  } catch (e) {
    if (e instanceof RateLimitError) return { ok: false, message: MESSAGES[e.kind] };
    console.error("[devis] enregistrement impossible :", e instanceof Error ? e.message : e);
    return { ok: false, message: MESSAGES.technical };
  }
}

/**
 * Rattache au compte les devis envoyés sans compte avec la même adresse email (en minuscules),
 * uniquement si l'email du compte est confirmé dans Supabase Auth (auth.users.email_confirmed_at).
 * Rattache aussi les accusés de réception de ces devis-là (et d'aucun autre). Renvoie le nombre de devis rattachés.
 * À appeler côté serveur pour le compte connecté (ex. à l'ouverture de /compte, lot E).
 */
export async function attachGuestQuotesToProfile(profile: { id: string }): Promise<number> {
  const rows = await db.$queryRaw<{ email: string | null; confirmed: boolean }[]>`
    SELECT "email", ("email_confirmed_at" IS NOT NULL) AS "confirmed"
    FROM auth.users WHERE "id" = ${profile.id}::uuid`;
  const account = rows[0];
  if (!account?.confirmed || !account.email) return 0;
  const email = account.email.trim().toLowerCase();

  return db.$transaction(async (tx) => {
    // Devis invités de cette adresse, rattachés en une requête qui renvoie leurs identifiants.
    const attached = await tx.quote.updateManyAndReturn({
      where: { profileId: null, contactEmail: email },
      data: { profileId: profile.id },
      select: { id: true },
    });
    if (attached.length > 0) {
      // Uniquement les accusés client de CES devis (meta.type = "quote" et meta.id dans la liste),
      // jamais d'autres notifications adressées au même email.
      await tx.notification.updateMany({
        where: {
          profileId: null,
          recipient: email,
          AND: [
            { meta: { path: ["type"], equals: "quote" } },
            { meta: { path: ["audience"], equals: "client" } },
            { OR: attached.map((q) => ({ meta: { path: ["id"], equals: q.id } })) },
          ],
        },
        data: { profileId: profile.id },
      });
    }
    return attached.length;
  });
}
