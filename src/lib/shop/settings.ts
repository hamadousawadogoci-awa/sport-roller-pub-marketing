// Réglages de la boutique lus dans les variables d'environnement (module pur ; valeurs serveur uniquement).
// Rien n'est inventé : sans DELIVERY_FEE_FCFA, la livraison n'est pas chiffrée (deliveryFeePending).

type Env = Readonly<Record<string, string | undefined>>;

/** Plafond de sécurité des frais de livraison (1 000 000 FCFA) : au-delà, la valeur est jugée erronée. */
const DELIVERY_FEE_MAX = 1_000_000;

/**
 * Frais de livraison (FCFA, entier ≥ 0) lus dans DELIVERY_FEE_FCFA.
 * Vide, absent ou invalide (décimales, négatif, texte) → null = non défini : le total est affiché hors livraison.
 */
export function deliveryFeeFromEnv(env: Env = process.env): number | null {
  const raw = env.DELIVERY_FEE_FCFA?.trim();
  if (!raw || !/^\d{1,7}$/.test(raw)) return null;
  const fee = Number(raw);
  return Number.isSafeInteger(fee) && fee <= DELIVERY_FEE_MAX ? fee : null;
}

/** Valeur lue au démarrage du serveur (null dans le navigateur : la variable n'y est pas exposée). */
export const fraisLivraisonFCFA: number | null = deliveryFeeFromEnv();

/** Durée (minutes) pendant laquelle une commande non payée reste ouverte au paiement. */
export const DEFAULT_ORDER_HOLD_MINUTES = 60;
const HOLD_MIN = 5;
const HOLD_MAX = 7 * 24 * 60;

/** ORDER_HOLD_MINUTES ; absent ou invalide → 60, borné à 5..10080. */
export function orderHoldMinutes(env: Env = process.env): number {
  const raw = env.ORDER_HOLD_MINUTES?.trim();
  if (!raw || !/^\d{1,6}$/.test(raw)) return DEFAULT_ORDER_HOLD_MINUTES;
  return Math.min(HOLD_MAX, Math.max(HOLD_MIN, Number(raw)));
}

export function orderExpiry(now: Date, minutes: number = orderHoldMinutes()): Date {
  return new Date(now.getTime() + minutes * 60_000);
}
