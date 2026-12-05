// Résumé « Voici votre commande » : lignes pour l'écran + texte pour WhatsApp et les emails. Module pur.
// Les montants viennent toujours de la base (recalculés côté serveur), jamais du navigateur.
import { whatsappHref } from "@/content/contact";
import { formatDateTime, formatFCFA, formatPhoneCI } from "@/lib/format";
import { truncateForWhatsapp, WHATSAPP_URL_MAX, type SummaryLine } from "@/lib/quotes/summary";
import { fulfillmentLabels, type FulfillmentModeValue } from "./status";

export type { SummaryLine };

export type OrderSummaryItemInput = { label: string; quantity: number; unitPrice: number; lineTotal: number };

export type OrderSummaryInput = {
  items: readonly OrderSummaryItemInput[];
  fulfillmentMode: FulfillmentModeValue;
  zoneName?: string | null;
  address?: string | null;
  contactName: string;
  contactPhone: string;
  contactEmail?: string | null;
  subtotal: number;
  deliveryFee: number | null;
  deliveryFeePending: boolean;
  totalAmount: number;
  /** Au moins un article « à partir de » : total indicatif */
  priceToConfirm?: boolean;
  expiresAt?: Date | string | null;
};

export type OrderSummaryItem = OrderSummaryItemInput & { text: string };

export type OrderSummary = {
  reference: string | null;
  items: OrderSummaryItem[];
  lines: SummaryLine[];
  text: string;
  whatsappText: string;
  whatsappHref: string;
};

/** Phrase affichée quand la livraison n'est pas encore chiffrée (aucun montant inventé). */
export const DELIVERY_FEE_PENDING_TEXT = "à confirmer par notre équipe (non comprise dans le total)";
/** Retrait : seul le repère « Cocody » est connu (modalités exactes [À CONFIRMER] par l'entreprise). */
export const PICKUP_TEXT = "Retrait à Cocody — lieu exact et horaire confirmés par notre équipe";

/** « 2 × Roller Fitness – 38 – Noir : 50 000 FCFA (25 000 FCFA l'unité) » */
export function orderItemText(item: OrderSummaryItemInput): string {
  const unit = item.quantity > 1 ? ` (${formatFCFA(item.unitPrice)} l'unité)` : "";
  return `${item.quantity} × ${item.label} : ${formatFCFA(item.lineTotal)}${unit}`;
}

export function deliveryFeeText(input: Pick<OrderSummaryInput, "fulfillmentMode" | "deliveryFee">): string {
  if (input.fulfillmentMode === "PICKUP") return "Aucun (retrait sur place)";
  return input.deliveryFee === null ? DELIVERY_FEE_PENDING_TEXT : formatFCFA(input.deliveryFee);
}

export function totalText(input: Pick<OrderSummaryInput, "totalAmount" | "deliveryFeePending" | "priceToConfirm">): string {
  const amount = input.deliveryFeePending ? `${formatFCFA(input.totalAmount)} hors livraison` : formatFCFA(input.totalAmount);
  return input.priceToConfirm ? `à partir de ${amount} (prix final à confirmer selon le modèle)` : amount;
}

export function buildOrderSummaryLines(data: OrderSummaryInput, reference?: string | null): SummaryLine[] {
  const lines: SummaryLine[] = [];
  const push = (label: string, value: string | undefined | null) => {
    if (value) lines.push({ label, value });
  };
  push("Référence", reference);
  push("Articles", data.items.map(orderItemText).join(" ; "));
  push("Sous-total", formatFCFA(data.subtotal));
  push("Livraison", deliveryFeeText(data));
  push("Total", totalText(data));
  push("Remise", data.fulfillmentMode === "PICKUP" ? PICKUP_TEXT : fulfillmentLabels.DELIVERY);
  if (data.fulfillmentMode === "DELIVERY") {
    push("Commune", data.zoneName);
    push("Adresse", data.address);
  }
  push("Nom", data.contactName);
  push("Téléphone", formatPhoneCI(data.contactPhone));
  push("Email", data.contactEmail);
  if (data.expiresAt) push("À payer avant le", formatDateTime(data.expiresAt));
  return lines;
}

function linesToText(lines: SummaryLine[]): string {
  return lines.map((l) => `${l.label} : ${l.value}`).join("\n");
}

/** Texte WhatsApp : intro + articles (un par ligne) + totaux + remise + coordonnées ; raccourci si trop long. */
export function buildOrderWhatsappText(data: OrderSummaryInput, reference?: string | null, maxUrl = WHATSAPP_URL_MAX): string {
  const intro = reference
    ? `Bonjour, je viens de passer une commande sur la boutique du site (réf. ${reference}).`
    : "Bonjour, je souhaite commander sur la boutique.";
  const items = data.items.map((i) => `- ${orderItemText(i)}`).join("\n");
  const rest = buildOrderSummaryLines(data, reference).filter((l) => l.label !== "Référence" && l.label !== "Articles");
  return truncateForWhatsapp([intro, items, linesToText(rest)].join("\n\n"), maxUrl);
}

export function buildOrderSummary(data: OrderSummaryInput, reference?: string | null): OrderSummary {
  const lines = buildOrderSummaryLines(data, reference);
  const whatsappText = buildOrderWhatsappText(data, reference);
  return {
    reference: reference ?? null,
    items: data.items.map((i) => ({
      label: i.label,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
      text: orderItemText(i),
    })),
    lines,
    text: linesToText(lines),
    whatsappText,
    // Numéro lu dans src/content/contact.ts (source unique).
    whatsappHref: whatsappHref(whatsappText),
  };
}
