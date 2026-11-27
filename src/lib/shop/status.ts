// Cycle de vie d'une commande de la boutique (CLAUDE.md §7 règles 4 et 6). Module pur, sans accès à la base.
// PENDING_PAYMENT → PAID (webhook signé, étape 8 : le stock est décrémenté à ce moment-là, jamais avant)
// PENDING_PAYMENT → EXPIRED (non payée à temps ; aucun stock à rendre) | CANCELLED (paiement échoué, annulation)
// PAID → FULFILLED (livrée ou retirée) | CANCELLED (annulation d'une commande payée : stock remis une fois)

export const orderStatuses = ["PENDING_PAYMENT", "PAID", "FULFILLED", "CANCELLED", "EXPIRED"] as const;
export type OrderStatusValue = (typeof orderStatuses)[number];

export const fulfillmentModes = ["DELIVERY", "PICKUP"] as const;
export type FulfillmentModeValue = (typeof fulfillmentModes)[number];

export const orderStatusLabels: Record<OrderStatusValue, string> = {
  PENDING_PAYMENT: "En attente de paiement",
  PAID: "Payée",
  FULFILLED: "Terminée",
  CANCELLED: "Annulée",
  EXPIRED: "Expirée (non payée)",
};

export const fulfillmentLabels: Record<FulfillmentModeValue, string> = {
  DELIVERY: "Livraison",
  PICKUP: "Retrait sur place",
};

/** Libellé tenant compte du mode de remise : « Livrée » ou « Retirée » une fois terminée. */
export function orderStatusLabel(status: OrderStatusValue, mode?: FulfillmentModeValue | null): string {
  if (status === "FULFILLED" && mode) return mode === "DELIVERY" ? "Livrée" : "Retirée";
  return orderStatusLabels[status];
}

export function isOrderStatus(value: unknown): value is OrderStatusValue {
  return typeof value === "string" && (orderStatuses as readonly string[]).includes(value);
}

/** Statut final : plus aucun changement possible. */
export function isFinalOrderStatus(status: OrderStatusValue): boolean {
  return status === "CANCELLED" || status === "EXPIRED" || status === "FULFILLED";
}

/** Statuts dans lesquels le stock a été décrémenté (paiement confirmé). */
export function isPaidOrderStatus(status: OrderStatusValue): boolean {
  return status === "PAID" || status === "FULFILLED";
}
