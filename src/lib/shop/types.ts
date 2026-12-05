// Types partagés de la boutique (serveur ↔ pages ↔ espace client). Aucun champ interne
// (jamais le stock exact, l'empreinte d'IP, les identifiants de commande ou de profil).
import type { FulfillmentModeValue, OrderStatusValue } from "./status";
import type { OrderSummary } from "./summary";

export type { OrderSummary };

/** Variante telle que vue par le public. `available` = stock plafonné à 10 ; 0 = rupture. Prix en FCFA. */
export type ShopVariant = {
  id: string;
  sku: string;
  size: string | null;
  color: string | null;
  price: number;
  available: number;
};

/** Produit actif avec ses variantes actives (au moins une). `priceFrom` = plus petit prix des variantes (FCFA). */
export type ShopProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  images: string[];
  priceFrom: number;
  /** Prix de départ : affiché « À partir de » */
  priceIsFrom: boolean;
  variants: ShopVariant[];
};

// ─── Panier recalculé côté serveur (priceCart) ──────────────────────────────

export type CartLine = {
  variantId: string;
  productSlug: string;
  productName: string;
  /** « Produit – taille – couleur » */
  label: string;
  size: string | null;
  color: string | null;
  image: string | null;
  /** Prix lu en base (FCFA) */
  unitPrice: number;
  priceIsFrom: boolean;
  /** Quantité retenue (ramenée au stock disponible si besoin) */
  quantity: number;
  lineTotal: number;
  /** Quantité maximale qu'on peut choisir pour cette ligne (≤ 20) */
  maxQuantity: number;
};

/** OUT_OF_STOCK = rupture (ligne retirée) ; REDUCED = quantité réduite ; REMOVED = article retiré de la vente. */
export type CartIssueKind = "OUT_OF_STOCK" | "REDUCED" | "REMOVED";

export type CartIssue = {
  variantId: string;
  kind: CartIssueKind;
  /** Libellé de l'article s'il est connu */
  label: string | null;
  requested: number;
  /** Quantité retenue (0 si la ligne est retirée) */
  quantity: number;
  /** Message en français à afficher */
  message: string;
};

export type PriceCartResult =
  | {
      ok: true;
      lines: CartLine[];
      issues: CartIssue[];
      /** Somme des lignes (FCFA) */
      subtotal: number;
      itemCount: number;
      /** Frais de livraison configurés (FCFA) ; null = livraison à chiffrer par l'entreprise */
      deliveryFee: number | null;
      currency: "XOF";
    }
  | { ok: false; code: "VALIDATION" | "TECHNICAL"; errors?: Record<string, string>; message?: string };

// ─── Commande (createOrder) ─────────────────────────────────────────────────

/**
 * Codes d'erreur de createOrder :
 * VALIDATION (voir `errors` par champ), OUT_OF_STOCK (voir `items` : rupture, quantité insuffisante ou article retiré),
 * ZONE (commune de livraison non desservie), RATE_LIMIT (trop de commandes), SPAM (robot présumé), TECHNICAL.
 */
export type OrderErrorCode = "VALIDATION" | "OUT_OF_STOCK" | "ZONE" | "RATE_LIMIT" | "SPAM" | "TECHNICAL";

export type OutOfStockItem = {
  variantId: string;
  label: string | null;
  requested: number;
  /** Quantité encore disponible (plafonnée à 20) ; 0 = rupture ou article retiré */
  available: number;
  reason: "OUT_OF_STOCK" | "INSUFFICIENT" | "REMOVED";
  message: string;
};

export type CreateOrderResult =
  | {
      ok: true;
      /** Ex. CMD-2026-0001 */
      reference: string;
      status: "PENDING_PAYMENT";
      subtotal: number;
      /** 0 en retrait ; null = livraison à chiffrer */
      deliveryFee: number | null;
      /** Total à payer (FCFA), hors livraison si deliveryFeePending */
      totalAmount: number;
      deliveryFeePending: boolean;
      /** Fin du délai de paiement (ISO 8601) ; null = prix à confirmer, pas de délai */
      expiresAt: string | null;
      priceToConfirm: boolean;
      summary: OrderSummary;
      /** Paiement en ligne proposé (agrégateur configuré et montant définitif). */
      onlinePayment?: boolean;
      /** Lien de paiement signé pour un client sans compte (à garder en mémoire seulement, jamais dans l'URL). */
      payToken?: string;
    }
  | {
      ok: false;
      code: OrderErrorCode;
      /** Erreurs par champ (noms des champs de orderRequestSchema, ex. "address", "items.0.quantity"), en français. */
      errors?: Record<string, string>;
      /** Message général en français. */
      message?: string;
      /** OUT_OF_STOCK : articles concernés. */
      items?: OutOfStockItem[];
    };

// ─── Espace client ──────────────────────────────────────────────────────────

export type ClientOrderItem = {
  label: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  /** Lien vers la fiche si le produit existe encore */
  productSlug: string | null;
};

/** Commande vue par son propriétaire. Dates en ISO 8601 ; montants en FCFA. */
export type ClientOrder = {
  reference: string;
  status: OrderStatusValue;
  statusLabel: string;
  createdAt: string;
  paidAt: string | null;
  /** Fin du délai de paiement, seulement si la commande est encore en attente. */
  expiresAt: string | null;
  fulfillmentMode: FulfillmentModeValue;
  fulfillmentLabel: string;
  deliveryAddress: string | null;
  zoneName: string | null;
  subtotal: number;
  deliveryFee: number | null;
  deliveryFeePending: boolean;
  priceToConfirm: boolean;
  totalAmount: number;
  currency: "XOF";
  items: ClientOrderItem[];
};
