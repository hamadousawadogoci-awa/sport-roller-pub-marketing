// Lecture des créneaux et des réservations (sans « use server »). Côté serveur uniquement.
// Le public voit les créneaux et les places restantes, jamais la liste des participants.
// Chaque lecture client reçoit le profil connecté en paramètre ; l'identifiant du client ne vient jamais de l'URL.
// Champs internes jamais sélectionnés : ipHash, profileId, orderId, identifiants, consentement.
import { db } from "@/lib/db";
import { isBookingReference } from "@/lib/bookings/reference";
import { bookingStatusLabels } from "@/lib/bookings/status";
import type { ClientBooking, GroupSession } from "@/lib/bookings/types";
import type { Prisma } from "@/generated/prisma/client";
import { releaseExpiredHolds } from "./bookings";

export { attachGuestBookingsToProfile } from "./bookings";

async function releaseQuietly(now: Date) {
  try {
    await releaseExpiredHolds(now);
  } catch (e) {
    console.error("[réservations] libération des places échues impossible :", e instanceof Error ? e.message : e);
  }
}

/**
 * Créneaux de cours en groupe à venir (SCHEDULED, futurs, formule collective active), du plus proche au plus lointain.
 * Rend d'abord les places dont le blocage est échu. Dates en ISO 8601 (affichage à l'heure d'Abidjan côté page).
 */
export async function getUpcomingGroupSessions(opts: { limit?: number; now?: Date } = {}): Promise<GroupSession[]> {
  const now = opts.now ?? new Date();
  const limit = Math.min(Math.max(1, Math.trunc(opts.limit ?? 100)), 500);
  await releaseQuietly(now);
  const rows = await db.courseSession.findMany({
    where: { status: "SCHEDULED", startsAt: { gt: now }, courseType: { isGroup: true, isActive: true } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take: limit,
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      location: true,
      capacity: true,
      bookedCount: true,
      zone: { select: { slug: true, name: true } },
      level: { select: { name: true } },
    },
  });
  return rows.map((s) => ({
    id: s.id,
    startsAt: s.startsAt.toISOString(),
    endsAt: s.endsAt.toISOString(),
    zoneSlug: s.zone?.slug ?? null,
    zoneName: s.zone?.name ?? null,
    location: s.location,
    levelName: s.level?.name ?? null,
    capacity: s.capacity,
    seatsLeft: Math.max(0, s.capacity - s.bookedCount),
  }));
}

const clientSelect = {
  reference: true,
  status: true,
  createdAt: true,
  participantName: true,
  participantAge: true,
  address: true,
  preferredDate: true,
  notes: true,
  holdExpiresAt: true,
  courseType: { select: { name: true, slug: true } },
  level: { select: { name: true } },
  zone: { select: { name: true } },
  session: { select: { startsAt: true, endsAt: true, location: true, zone: { select: { name: true } } } },
} satisfies Prisma.BookingSelect;

type ClientRow = Prisma.BookingGetPayload<{ select: typeof clientSelect }>;

function toClientBooking(row: ClientRow): ClientBooking {
  return {
    reference: row.reference,
    status: row.status,
    statusLabel: bookingStatusLabels[row.status],
    createdAt: row.createdAt.toISOString(),
    courseName: row.courseType.name,
    courseSlug: row.courseType.slug,
    levelName: row.level?.name ?? null,
    zoneName: row.zone?.name ?? row.session?.zone?.name ?? null,
    participantName: row.participantName,
    participantAge: row.participantAge,
    address: row.address,
    preferredDate: row.preferredDate ? row.preferredDate.toISOString().slice(0, 10) : null,
    notes: row.notes,
    holdExpiresAt: row.status === "PENDING_PAYMENT" && row.holdExpiresAt ? row.holdExpiresAt.toISOString() : null,
    session: row.session
      ? {
          startsAt: row.session.startsAt.toISOString(),
          endsAt: row.session.endsAt.toISOString(),
          location: row.session.location,
          zoneName: row.session.zone?.name ?? null,
        }
      : null,
  };
}

/** Réservations du client connecté, de la plus récente à la plus ancienne. */
export async function listProfileBookings(profile: { id: string }): Promise<ClientBooking[]> {
  await releaseQuietly(new Date());
  const rows = await db.booking.findMany({
    where: { profileId: profile.id },
    orderBy: { createdAt: "desc" },
    select: clientSelect,
  });
  return rows.map(toClientBooking);
}

/** Une réservation du client connecté ; null si la référence n'existe pas OU appartient à quelqu'un d'autre (→ 404). */
export async function getProfileBooking(profile: { id: string }, reference: string): Promise<ClientBooking | null> {
  if (!isBookingReference(reference)) return null;
  await releaseQuietly(new Date());
  const row = await db.booking.findFirst({ where: { reference, profileId: profile.id }, select: clientSelect });
  return row ? toClientBooking(row) : null;
}
