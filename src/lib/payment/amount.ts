// Conversion des montants entre le site (entiers FCFA) et les agrégateurs (chaînes décimales, ex. "25000.00").
// Module pur. Règle n° 1 : le FCFA n'a pas de centimes ; tout montant non entier est REFUSÉ (jamais arrondi).

/** Plafond de sécurité d'un paiement en ligne (FCFA). Au-delà : refus (montant aberrant). */
export const MAX_PAYMENT_FCFA = 50_000_000;

/** 25000 → "25000.00" (format décimal attendu par l'API ; jamais de nombre flottant). */
export function toDecimalString(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error(`Montant FCFA invalide : ${amount}`);
  return `${amount}.00`;
}

/**
 * "25000.00" | "25000" | 25000 → 25000. Renvoie null si la valeur n'est pas un entier positif exact
 * ("25000.50", "-1", "2.5e4", "", NaN, 1e20…) : un montant douteux n'est jamais accepté.
 */
export function parseFcfaAmount(value: unknown): number | null {
  if (typeof value === "number") return Number.isSafeInteger(value) && value > 0 ? value : null;
  if (typeof value !== "string") return null;
  const m = /^(\d{1,12})(?:\.0{1,2})?$/.exec(value.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Montant payable en ligne : entier strictement positif et sous le plafond. */
export function isPayableAmount(amount: number | null | undefined): amount is number {
  return typeof amount === "number" && Number.isSafeInteger(amount) && amount > 0 && amount <= MAX_PAYMENT_FCFA;
}
