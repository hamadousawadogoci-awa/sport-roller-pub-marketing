// Références des réservations (module pur) : RS-<année>-<numéro>, ex. RS-2026-0001.
// Sert aussi à rejeter une adresse mal formée AVANT toute requête en base (404, jamais 500).

export const BOOKING_REFERENCE_PREFIX = "RS";
export const BOOKING_REFERENCE_PATTERN = /^RS-\d{4}-\d{4,}$/;
const BOOKING_REFERENCE_MAX = 24;

export function formatBookingReference(year: number, value: number): string {
  return `${BOOKING_REFERENCE_PREFIX}-${year}-${String(value).padStart(4, "0")}`;
}

export function isBookingReference(value: unknown): value is string {
  return typeof value === "string" && value.length <= BOOKING_REFERENCE_MAX && BOOKING_REFERENCE_PATTERN.test(value);
}

/** Segment d'URL `[reference]` → référence valide, ou null (encodage invalide compris). */
export function parseBookingReferenceParam(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > BOOKING_REFERENCE_MAX * 3) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return isBookingReference(decoded) ? decoded : null;
}
