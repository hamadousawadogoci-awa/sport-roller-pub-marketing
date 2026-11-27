// Références des commandes de la boutique (module pur) : CMD-<année>-<numéro>, ex. CMD-2026-0001.
// Sert aussi à rejeter une adresse mal formée AVANT toute requête en base (404, jamais 500).

export const ORDER_REFERENCE_PREFIX = "CMD";
export const ORDER_REFERENCE_PATTERN = /^CMD-\d{4}-\d{4,}$/;
const ORDER_REFERENCE_MAX = 24;

export function formatOrderReference(year: number, value: number): string {
  return `${ORDER_REFERENCE_PREFIX}-${year}-${String(value).padStart(4, "0")}`;
}

export function isOrderReference(value: unknown): value is string {
  return typeof value === "string" && value.length <= ORDER_REFERENCE_MAX && ORDER_REFERENCE_PATTERN.test(value);
}

/** Segment d'URL `[reference]` → référence valide, ou null (encodage invalide compris). */
export function parseOrderReferenceParam(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > ORDER_REFERENCE_MAX * 3) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return isOrderReference(decoded) ? decoded : null;
}
