// Cycle de vie d'un devis (CLAUDE.md §6 et §7 règle 3). Module pur, sans accès à la base.
// REQUESTED → PRICED | REJECTED ; PRICED → ACCEPTED | REJECTED ; ACCEPTED → PAID (webhook de paiement uniquement).

export const quoteStatuses = ["REQUESTED", "PRICED", "ACCEPTED", "PAID", "REJECTED"] as const;
export type QuoteStatusValue = (typeof quoteStatuses)[number];

/** Qui déclenche le changement : l'entreprise, le client, ou le webhook signé de l'agrégateur. */
export type QuoteActor = "admin" | "client" | "webhook";

export const quoteStatusLabels: Record<QuoteStatusValue, string> = {
  REQUESTED: "Demande reçue",
  PRICED: "Prix proposé",
  ACCEPTED: "Accepté",
  PAID: "Payé",
  REJECTED: "Refusé",
};

/** Transitions autorisées et acteurs qui peuvent les déclencher. Tout ce qui n'est pas listé est interdit. */
const transitions: Record<QuoteStatusValue, Partial<Record<QuoteStatusValue, readonly QuoteActor[]>>> = {
  REQUESTED: { PRICED: ["admin"], REJECTED: ["admin"] },
  PRICED: { ACCEPTED: ["client"], REJECTED: ["admin", "client"] },
  // Paiement confirmé uniquement par le webhook (règle 4), jamais par l'admin ni par la page de retour.
  ACCEPTED: { PAID: ["webhook"] },
  PAID: {},
  REJECTED: {},
};

export function isQuoteStatus(value: unknown): value is QuoteStatusValue {
  return typeof value === "string" && (quoteStatuses as readonly string[]).includes(value);
}

/** Vrai si `actor` peut faire passer un devis de `from` à `to`. */
export function canTransition(from: QuoteStatusValue, to: QuoteStatusValue, actor: QuoteActor): boolean {
  return transitions[from]?.[to]?.includes(actor) ?? false;
}

/** Statuts atteignables depuis `from` (tous acteurs confondus). */
export function nextStatuses(from: QuoteStatusValue): QuoteStatusValue[] {
  return Object.keys(transitions[from] ?? {}) as QuoteStatusValue[];
}

/** Statut final : plus aucune transition possible. */
export function isFinalStatus(status: QuoteStatusValue): boolean {
  return nextStatuses(status).length === 0;
}
