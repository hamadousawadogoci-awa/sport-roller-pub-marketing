// Cycle de vie d'une réservation de cours (CLAUDE.md §7 règle 5). Module pur, sans accès à la base.
// PENDING_PAYMENT → CONFIRMED (paiement confirmé par le webhook, ou l'entreprise à l'étape 10)
// PENDING_PAYMENT → EXPIRED (place bloquée trop longtemps) | CANCELLED (paiement échoué, annulation)
// CONFIRMED → CANCELLED (annulation par l'entreprise)

export const bookingStatuses = ["PENDING_PAYMENT", "CONFIRMED", "CANCELLED", "EXPIRED"] as const;
export type BookingStatusValue = (typeof bookingStatuses)[number];

/** Statuts qui occupent une place dans un créneau collectif (comptés dans bookedCount). */
export const seatHoldingStatuses = ["PENDING_PAYMENT", "CONFIRMED"] as const satisfies readonly BookingStatusValue[];

export const bookingStatusLabels: Record<BookingStatusValue, string> = {
  // Tant que le paiement en ligne n'existe pas (étape 8), l'entreprise confirme elle-même.
  PENDING_PAYMENT: "En attente de confirmation",
  CONFIRMED: "Confirmée",
  CANCELLED: "Annulée",
  EXPIRED: "Expirée",
};

export function isBookingStatus(value: unknown): value is BookingStatusValue {
  return typeof value === "string" && (bookingStatuses as readonly string[]).includes(value);
}

/** Vrai si la réservation occupe une place (en attente ou confirmée). */
export function holdsSeat(status: BookingStatusValue): boolean {
  return (seatHoldingStatuses as readonly string[]).includes(status);
}

/** Statut final : plus aucun changement possible. */
export function isFinalBookingStatus(status: BookingStatusValue): boolean {
  return status === "CANCELLED" || status === "EXPIRED";
}

// ─── Durée de blocage d'une place ───────────────────────────────────────────

/** 24 h tant que le paiement en ligne n'existe pas ; l'étape 8 passera BOOKING_HOLD_MINUTES à ~15. */
export const DEFAULT_BOOKING_HOLD_MINUTES = 1440;
const HOLD_MIN = 5;
const HOLD_MAX = 7 * 24 * 60;

/** Durée de blocage (minutes) lue dans BOOKING_HOLD_MINUTES ; valeur absente ou invalide → 1440, bornée à 5..10080. */
export function bookingHoldMinutes(env: Readonly<Record<string, string | undefined>> = process.env): number {
  const raw = env.BOOKING_HOLD_MINUTES?.trim();
  if (!raw || !/^\d{1,6}$/.test(raw)) return DEFAULT_BOOKING_HOLD_MINUTES;
  return Math.min(HOLD_MAX, Math.max(HOLD_MIN, Number(raw)));
}

/** Fin du blocage d'une place prise à `now`. */
export function holdExpiry(now: Date, minutes: number = bookingHoldMinutes()): Date {
  return new Date(now.getTime() + minutes * 60_000);
}
