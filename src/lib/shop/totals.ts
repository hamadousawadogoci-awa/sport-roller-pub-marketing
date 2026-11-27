// Calculs purs de la boutique, en entiers FCFA (CLAUDE.md §7 règles 1 et 2).
// Les prix utilisés ici viennent TOUJOURS de la base (jamais du navigateur).
import type { FulfillmentModeValue } from "./status";

/** Bornes du panier (cohérentes avec la contrainte CHECK des lignes de commande : 1 à 20). */
export const CART_LIMITS = { maxLines: 20, maxQuantity: 20 } as const;
/** Stock affiché au public : plafonné (on ne révèle jamais le stock exact). */
export const AVAILABLE_DISPLAY_CAP = 10;

export type CartItem = { variantId: string; quantity: number };

/** Fusionne les lignes d'une même variante (quantités additionnées), en gardant l'ordre de première apparition. */
export function mergeCartItems(items: readonly CartItem[]): CartItem[] {
  const merged = new Map<string, number>();
  for (const { variantId, quantity } of items) merged.set(variantId, (merged.get(variantId) ?? 0) + quantity);
  return [...merged].map(([variantId, quantity]) => ({ variantId, quantity }));
}

/** Quantité disponible affichée : stock plafonné à 10 ; 0 = rupture. */
export function displayAvailable(stock: number): number {
  return Math.max(0, Math.min(AVAILABLE_DISPLAY_CAP, Math.trunc(stock)));
}

function assertAmount(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${label} invalide (entier FCFA ≥ 0 attendu) : ${value}`);
}

export type PricedLine = { unitPrice: number; quantity: number };

export type OrderTotals = {
  lines: { unitPrice: number; quantity: number; lineTotal: number }[];
  /** Somme des lignes (FCFA) */
  subtotal: number;
  /** Frais de livraison (FCFA) ; 0 en retrait ; null = livraison non encore chiffrée */
  deliveryFee: number | null;
  /** Vrai si la livraison reste à chiffrer : le total ne la comprend pas. */
  deliveryFeePending: boolean;
  /** Sous-total + livraison connue (FCFA) */
  totalAmount: number;
};

/**
 * Totaux d'une commande. Lève une erreur sur toute valeur non entière ou négative (jamais de décimales en XOF).
 * `deliveryFee` = frais configurés (null = non définis) ; ignorés en retrait sur place.
 */
export function computeOrderTotals(
  lines: readonly PricedLine[],
  mode: FulfillmentModeValue,
  deliveryFee: number | null,
): OrderTotals {
  const out = lines.map(({ unitPrice, quantity }) => {
    assertAmount(unitPrice, "Prix unitaire");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > CART_LIMITS.maxQuantity) {
      throw new Error(`Quantité invalide : ${quantity}`);
    }
    const lineTotal = unitPrice * quantity;
    assertAmount(lineTotal, "Total de ligne");
    return { unitPrice, quantity, lineTotal };
  });
  const subtotal = out.reduce((sum, l) => sum + l.lineTotal, 0);
  assertAmount(subtotal, "Sous-total");
  const fee = mode === "PICKUP" ? 0 : deliveryFee;
  if (fee !== null) assertAmount(fee, "Frais de livraison");
  const totalAmount = subtotal + (fee ?? 0);
  assertAmount(totalAmount, "Total");
  return { lines: out, subtotal, deliveryFee: fee, deliveryFeePending: fee === null, totalAmount };
}

/** Libellé figé d'une ligne : « Produit – taille – couleur » (parties vides omises). */
export function variantLabel(productName: string, size?: string | null, color?: string | null): string {
  return [productName, size, color]
    .map((p) => p?.trim())
    .filter((p): p is string => Boolean(p))
    .join(" – ");
}
