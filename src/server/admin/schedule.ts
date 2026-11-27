// Administration des coachs, des créneaux (calendrier) et des réservations. Sans « use server ».
// Places : le compteur bookedCount n'est jamais modifié à la main ; annulation d'une réservation = cancelBooking (place rendue une seule fois).
import { db } from "@/lib/db";
import { zodFields } from "@/lib/admin/form";
import { abidjanDateTime, bookingActionSchema, coachSchema, idSchema, sessionSchema } from "@/lib/admin/validation";
import { cancelBooking, confirmBookingPayment } from "@/server/bookings";
import { deliverNotifications } from "@/server/notifications";
import { assertAdmin, type AdminActor } from "./guard";
import { done, fail, type AdminResult } from "./result";

// ─── Coachs ──────────────────────────────────────────────────────────────────

export async function listCoachesAdmin(admin: { role: string }) {
  assertAdmin(admin);
  return db.coach.findMany({ orderBy: [{ isActive: "desc" }, { displayName: "asc" }], include: { _count: { select: { sessions: true } } } });
}

export async function getCoachAdmin(admin: { role: string }, id: string) {
  assertAdmin(admin);
  if (!idSchema.safeParse(id).success) return null;
  return db.coach.findUnique({ where: { id } });
}

export async function saveCoach(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = coachSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const { id, bio, phone, ...rest } = parsed.data;
  const data = { ...rest, bio: bio ?? null, phone: phone ?? null };
  if (id) {
    const res = await db.coach.updateMany({ where: { id }, data });
    return res.count === 1 ? done("Coach enregistré.") : fail("Coach introuvable.");
  }
  const created = await db.coach.create({ data, select: { id: true } });
  return done("Coach ajouté.", `/admin/coachs/${created.id}`);
}

// ─── Créneaux ────────────────────────────────────────────────────────────────

export async function listSessionsAdmin(admin: { role: string }, opts: { upcoming: boolean }) {
  assertAdmin(admin);
  const now = new Date();
  return db.courseSession.findMany({
    where: opts.upcoming ? { endsAt: { gte: now } } : { endsAt: { lt: now } },
    orderBy: { startsAt: opts.upcoming ? "asc" : "desc" },
    take: 100,
    select: {
      id: true, startsAt: true, endsAt: true, capacity: true, bookedCount: true, status: true, location: true,
      courseType: { select: { name: true } }, coach: { select: { displayName: true } }, zone: { select: { name: true } },
    },
  });
}

export async function getSessionAdmin(admin: { role: string }, id: string) {
  assertAdmin(admin);
  if (!idSchema.safeParse(id).success) return null;
  return db.courseSession.findUnique({
    where: { id },
    include: {
      courseType: { select: { name: true, isGroup: true } },
      bookings: {
        orderBy: { createdAt: "asc" },
        select: { reference: true, status: true, participantName: true, contactName: true, contactPhone: true, createdAt: true },
      },
    },
  });
}

/** Listes pour les formulaires de créneau. */
export async function getScheduleOptions(admin: { role: string }) {
  assertAdmin(admin);
  const [courseTypes, coaches, levels, zones] = await Promise.all([
    db.courseType.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.coach.findMany({ where: { isActive: true }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
    db.level.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.zone.findMany({ where: { isServed: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  return { courseTypes, coaches, levels, zones };
}

export async function saveSession(admin: AdminActor, input: unknown, now: Date = new Date()): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const d = parsed.data;
  const startsAt = abidjanDateTime(d.day, d.startTime);
  const endsAt = abidjanDateTime(d.day, d.endTime);
  if (!startsAt || !endsAt) return fail("Date ou heure invalide.");

  const [courseType, coach, level, zone] = await Promise.all([
    db.courseType.findUnique({ where: { id: d.courseTypeId }, select: { id: true } }),
    d.coachId ? db.coach.findUnique({ where: { id: d.coachId }, select: { id: true, isActive: true } }) : null,
    d.levelId ? db.level.findUnique({ where: { id: d.levelId }, select: { id: true } }) : null,
    d.zoneId ? db.zone.findUnique({ where: { id: d.zoneId }, select: { id: true, isServed: true } }) : null,
  ]);
  if (!courseType) return fail("Formule de cours inconnue.", { courseTypeId: "Choisissez une formule." });
  if (d.coachId && !coach?.isActive) return fail("Coach inconnu ou désactivé.", { coachId: "Choisissez un coach actif." });
  if (d.levelId && !level) return fail("Niveau inconnu.", { levelId: "Niveau inconnu." });
  if (d.zoneId && !zone?.isServed) return fail("Commune inconnue ou non desservie.", { zoneId: "Choisissez une commune desservie." });

  const data = {
    courseTypeId: d.courseTypeId,
    coachId: d.coachId ?? null,
    levelId: d.levelId ?? null,
    zoneId: d.zoneId ?? null,
    location: d.location ?? null,
    startsAt,
    endsAt,
    capacity: d.capacity,
  };

  if (!d.id) {
    if (startsAt.getTime() <= now.getTime()) return fail("Le créneau doit être dans le futur.", { day: "Choisissez une date à venir." });
    const created = await db.courseSession.create({ data, select: { id: true } });
    return done("Créneau créé.", `/admin/calendrier/${created.id}`);
  }

  const existing = await db.courseSession.findUnique({ where: { id: d.id }, select: { bookedCount: true, courseTypeId: true, status: true } });
  if (!existing) return fail("Créneau introuvable.");
  if (existing.status !== "SCHEDULED") return fail("Un créneau annulé ou terminé ne peut plus être modifié.");
  if (existing.bookedCount > 0 && existing.courseTypeId !== d.courseTypeId) {
    return fail("Des places sont déjà réservées : la formule ne peut plus changer.", { courseTypeId: "Impossible : des réservations existent." });
  }
  // La capacité ne peut pas descendre sous les places prises (vérifié dans la requête elle-même).
  const res = await db.courseSession.updateMany({ where: { id: d.id, status: "SCHEDULED", bookedCount: { lte: d.capacity } }, data });
  return res.count === 1 ? done("Créneau enregistré.") : fail("Capacité inférieure au nombre de places déjà réservées.", { capacity: "Trop basse : des places sont déjà prises." });
}

/** Annule un créneau seulement s'il n'a aucune réservation active (places à 0). Ou le marque comme terminé. */
export async function setSessionStatus(admin: AdminActor, id: unknown, status: "CANCELLED" | "COMPLETED"): Promise<AdminResult> {
  assertAdmin(admin);
  const sid = idSchema.safeParse(id);
  if (!sid.success) return fail("Identifiant invalide.");
  const res = await db.courseSession.updateMany({
    where: { id: sid.data, status: "SCHEDULED", ...(status === "CANCELLED" ? { bookedCount: 0 } : {}) },
    data: { status },
  });
  if (res.count === 1) return done(status === "CANCELLED" ? "Créneau annulé." : "Créneau marqué comme terminé.");
  return fail(status === "CANCELLED" ? "Impossible : des places sont réservées (annulez d'abord les réservations) ou le créneau est déjà clos." : "Ce créneau est déjà clos.");
}

// ─── Réservations ────────────────────────────────────────────────────────────

export async function listBookingsAdmin(admin: { role: string }) {
  assertAdmin(admin);
  return db.booking.findMany({
    where: { OR: [{ sessionId: null }, { status: "PENDING_PAYMENT" }] },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: {
      reference: true, status: true, participantName: true, contactName: true, contactPhone: true, preferredDate: true, address: true, createdAt: true,
      courseType: { select: { name: true, isGroup: true } }, session: { select: { startsAt: true } },
    },
  });
}

/**
 * CANCEL : annule (place rendue une seule fois). CONFIRM : uniquement pour un cours à domicile / individuel (sans paiement en ligne) ;
 * une réservation de cours collectif ne se confirme QUE par le paiement (webhook).
 */
export async function updateBooking(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = bookingActionSchema.safeParse(input);
  if (!parsed.success) return fail("Action invalide.", zodFields(parsed.error));
  const { reference, action } = parsed.data;
  const booking = await db.booking.findUnique({ where: { reference }, select: { id: true, status: true, courseType: { select: { isGroup: true } } } });
  if (!booking) return fail("Réservation introuvable.");

  if (action === "CANCEL") {
    const r = await cancelBooking(booking.id);
    if (!r.ok) return fail("L'annulation n'a pas pu être faite. Rechargez la page.");
    return done(r.changed ? "Réservation annulée." : "Cette réservation n'est plus active.");
  }
  if (booking.courseType.isGroup) return fail("Un cours collectif se confirme par le paiement du client : confirmation manuelle impossible.");
  if (booking.status !== "PENDING_PAYMENT") return fail("Seule une réservation en attente peut être confirmée.");
  const r = await confirmBookingPayment(booking.id);
  if (!r.ok) return fail("La confirmation n'a pas pu être faite. Rechargez la page.");
  await deliverNotifications(r.notificationIds);
  return done("Réservation confirmée. Le client a été prévenu.");
}
