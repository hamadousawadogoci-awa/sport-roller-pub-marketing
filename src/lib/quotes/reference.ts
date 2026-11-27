// Format des références de devis (module pur, testé dans tests/quotes/reference.test.ts).
// Sert à rejeter une adresse mal formée AVANT toute requête en base (404, jamais 500).

/** DV-<année sur 4 chiffres>-<numéro sur 4 chiffres ou plus>, ex. DV-2026-0001. */
export const QUOTE_REFERENCE_PATTERN = /^DV-\d{4}-\d{4,}$/;
/** Longueur maximale acceptée (évite de traiter des chaînes démesurées). */
const QUOTE_REFERENCE_MAX = 24;

export function isQuoteReference(value: unknown): value is string {
  return typeof value === "string" && value.length <= QUOTE_REFERENCE_MAX && QUOTE_REFERENCE_PATTERN.test(value);
}

/**
 * Segment d'URL `[reference]` → référence valide, ou null.
 * `decodeURIComponent` lève une erreur sur un encodage invalide (ex. « %E0 ») : on renvoie null au lieu de planter.
 */
export function parseQuoteReferenceParam(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > QUOTE_REFERENCE_MAX * 3) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return isQuoteReference(decoded) ? decoded : null;
}
