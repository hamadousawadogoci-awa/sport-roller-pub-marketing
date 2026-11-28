// Tarifs du devis instantané (/pub/devis). Module PUR : utilisé par l'écran (affichage) ET par le serveur,
// qui recalcule toujours le prix à partir des seules quantités (CLAUDE.md §7 règle 2). Montants entiers en FCFA.
//
// Tarifs fournis par le client le 2026-11-28 (modifiables ici, et seulement ici) :
// - Flyers : demi-journée 250 flyers / agent à 15 000 FCFA ; journée 500 flyers / agent à 25 000 FCFA.
//   Agents = flyers ÷ capacité, arrondi au supérieur. Plus de jours pour le même nombre de flyers : même prix.
//   Réduction : 20 % dès 1 000 flyers, 25 % dès 2 000, 30 % dès 5 000.
// - Hôtesses : 20 000 FCFA la demi-journée, 25 000 FCFA la journée, par hôtesse et par jour (sans réduction).
// - Caravane publicitaire : à partir de 260 000 FCFA la journée → prix indicatif, demande sans paiement (règle 3).
// - Acompte : 30 % du prix final, arrondi au franc supérieur ; frais SasPay à la charge de l'entreprise.

export const DEPOSIT_RATE = 0.3;

export const formulas = ["HALF_DAY", "FULL_DAY"] as const;
export type Formula = (typeof formulas)[number];
export const halfDaySlots = ["MORNING", "AFTERNOON"] as const;
export type HalfDaySlot = (typeof halfDaySlots)[number];

export const formulaInfo: Record<Formula, { label: string; hours: string }> = {
  HALF_DAY: { label: "Demi-journée", hours: "7h30–12h30 ou 14h30–17h30" },
  FULL_DAY: { label: "Journée complète", hours: "7h30–17h30" },
};
export const slotInfo: Record<HalfDaySlot, { label: string; hours: string }> = {
  MORNING: { label: "Matin", hours: "7h30–12h30" },
  AFTERNOON: { label: "Après-midi", hours: "14h30–17h30" },
};

export const FLYER_RATES: Record<Formula, { perAgent: number; pricePerAgent: number }> = {
  HALF_DAY: { perAgent: 250, pricePerAgent: 15_000 },
  FULL_DAY: { perAgent: 500, pricePerAgent: 25_000 },
};
/** Paliers de réduction, du plus haut au plus bas. */
export const FLYER_DISCOUNTS: readonly { minFlyers: number; rate: number }[] = [
  { minFlyers: 5_000, rate: 0.3 },
  { minFlyers: 2_000, rate: 0.25 },
  { minFlyers: 1_000, rate: 0.2 },
];
export const FLYER_LIMITS = { min: 1, max: 100_000 } as const;

export const HOSTESS_RATES: Record<Formula, number> = { HALF_DAY: 20_000, FULL_DAY: 25_000 };
export const HOSTESS_LIMITS = { min: 1, max: 50, daysMin: 1, daysMax: 30 } as const;

export const CARAVAN_DAY_FROM = 260_000;
export const CARAVAN_LIMITS = { daysMin: 1, daysMax: 30 } as const;

export type PriceBreakdown = {
  /** Prix avant réduction */
  subtotal: number;
  /** Taux de réduction (0, 0.2, 0.25, 0.3) */
  discountRate: number;
  /** Montant de la réduction */
  discount: number;
  /** Prix final */
  total: number;
  /** Acompte à payer en ligne */
  deposit: number;
};

export type FlyerOffer = PriceBreakdown & { formula: Formula; agents: number; pricePerAgent: number; perAgent: number };

const isCount = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

export function depositFor(total: number): number {
  return Math.ceil(total * DEPOSIT_RATE);
}

export function flyerDiscountRate(flyers: number): number {
  return FLYER_DISCOUNTS.find((d) => flyers >= d.minFlyers)?.rate ?? 0;
}

function breakdown(subtotal: number, discountRate: number): PriceBreakdown {
  // Réduction arrondie à l'entier inférieur : le client ne paie jamais plus que le taux annoncé.
  const discount = Math.floor(subtotal * discountRate);
  const total = subtotal - discount;
  return { subtotal, discountRate, discount, total, deposit: depositFor(total) };
}

/** Offre flyers pour une formule ; null si la quantité est hors limites. */
export function flyerOffer(flyers: number, formula: Formula): FlyerOffer | null {
  if (!isCount(flyers, FLYER_LIMITS.min, FLYER_LIMITS.max)) return null;
  const { perAgent, pricePerAgent } = FLYER_RATES[formula];
  const agents = Math.ceil(flyers / perAgent);
  return { formula, agents, perAgent, pricePerAgent, ...breakdown(agents * pricePerAgent, flyerDiscountRate(flyers)) };
}

/** Les deux formules (demi-journée, journée) pour un nombre de flyers ; [] si hors limites. */
export function flyerOffers(flyers: number): FlyerOffer[] {
  return formulas.map((f) => flyerOffer(flyers, f)).filter((o): o is FlyerOffer => o !== null);
}

export type HostessOffer = PriceBreakdown & { formula: Formula; hostesses: number; days: number; unitPrice: number };

export function hostessOffer(hostesses: number, formula: Formula, days: number): HostessOffer | null {
  if (!isCount(hostesses, HOSTESS_LIMITS.min, HOSTESS_LIMITS.max)) return null;
  if (!isCount(days, HOSTESS_LIMITS.daysMin, HOSTESS_LIMITS.daysMax)) return null;
  const unitPrice = HOSTESS_RATES[formula];
  return { formula, hostesses, days, unitPrice, ...breakdown(hostesses * days * unitPrice, 0) };
}

/** Caravane : prix « à partir de », jamais payable en ligne (validation du prix par l'entreprise). */
export function caravanFromPrice(days: number): number | null {
  if (!isCount(days, CARAVAN_LIMITS.daysMin, CARAVAN_LIMITS.daysMax)) return null;
  return days * CARAVAN_DAY_FROM;
}

/** "20 %" */
export function formatRate(rate: number): string {
  return `${Math.round(rate * 100)} %`;
}
