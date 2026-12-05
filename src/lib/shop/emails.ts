// Textes des emails liés aux commandes de la boutique (module pur). Français simple ; montants en FCFA lus en base.
import { entreprise } from "@/content/contact";
import { formatDateTime } from "@/lib/format";
import { isSingleLineText } from "@/lib/validation";
import type { EmailContent } from "@/lib/quotes/emails";
import { buildOrderSummaryLines, deliveryFeeText, orderItemText, PICKUP_TEXT, totalText, type OrderSummaryInput } from "./summary";
import { fulfillmentLabels } from "./status";

export type { EmailContent };

function greeting(name: string | undefined | null): string {
  const n = name?.trim();
  return n && isSingleLineText(n) ? `Bonjour ${n},` : "Bonjour,";
}

const contactLine = () =>
  `Une question ? WhatsApp : ${entreprise.whatsapp.display} — Téléphone : ${entreprise.phone.display}.`;

function itemsBlock(data: Pick<OrderSummaryInput, "items">): string[] {
  return data.items.map((i) => `- ${orderItemText(i)}`);
}

function totalsBlock(data: OrderSummaryInput): string[] {
  return [`Livraison : ${deliveryFeeText(data)}`, `Total : ${totalText(data)}`];
}

/** Notification à l'entreprise : toute la commande (adresse comprise) + coordonnées du client. */
export function companyOrderEmail(data: OrderSummaryInput, reference: string, siteUrl?: string): EmailContent {
  return {
    subject: `Nouvelle commande ${reference} — ${totalText(data)}`,
    body: [
      `Nouvelle commande boutique reçue sur le site (${reference}), en attente de paiement.`,
      "",
      buildOrderSummaryLines(data, reference)
        .filter((l) => l.label !== "Articles")
        .map((l) => `- ${l.label} : ${l.value}`)
        .join("\n"),
      "",
      "Articles :",
      ...itemsBlock(data),
      "",
      "Le stock n'est retiré qu'à la confirmation du paiement.",
      ...(data.priceToConfirm ? ["Prix « à partir de » : confirmez le prix final au client. Aucun paiement en ligne n'est proposé."] : []),
      ...(data.deliveryFeePending ? ["Frais de livraison à chiffrer et à communiquer au client."] : []),
      "Le client a accepté d'être recontacté.",
      ...(siteUrl ? [`Tableau de bord : ${siteUrl.replace(/\/+$/, "")}/admin`] : []),
    ].join("\n"),
  };
}

/**
 * Accusé de réception au client. Aucun texte libre saisi (l'adresse n'y figure pas) : le formulaire ne doit pas
 * servir à faire envoyer un texte quelconque à une adresse quelconque. Articles et montants viennent de la base.
 */
export function clientOrderEmail(
  data: OrderSummaryInput,
  reference: string,
  options: { hasAccount?: boolean } = {},
): EmailContent {
  return {
    subject: `Votre commande ${reference} est bien reçue`,
    body: [
      greeting(data.contactName),
      "",
      `Nous avons bien reçu votre commande. Votre référence : ${reference}.`,
      data.priceToConfirm
        ? "Le prix final dépend du modèle : notre équipe vous le confirme avant tout paiement."
        : `Elle sera confirmée dès réception du paiement${data.expiresAt ? `, à effectuer avant le ${formatDateTime(data.expiresAt)} (sinon elle est annulée automatiquement)` : ""}.`,
      "",
      "Articles :",
      ...itemsBlock(data),
      "",
      ...totalsBlock(data),
      `Remise : ${data.fulfillmentMode === "PICKUP" ? PICKUP_TEXT : fulfillmentLabels.DELIVERY}`,
      ...(data.fulfillmentMode === "DELIVERY" && data.zoneName ? [`Commune : ${data.zoneName}`] : []),
      "",
      options.hasAccount
        ? "Retrouvez votre commande dans votre espace client, rubrique « Mes commandes »."
        : "Vous pourrez retrouver votre commande dans votre espace client si vous créez un compte avec cette adresse email.",
      "",
      contactLine(),
      "Merci de rappeler votre référence dans vos messages.",
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** Confirmation au client : paiement reçu (webhook signé, étape 8). */
export function clientOrderPaidEmail(data: OrderSummaryInput, reference: string): EmailContent {
  return {
    subject: `Votre commande ${reference} est confirmée`,
    body: [
      greeting(data.contactName),
      "",
      `Nous avons bien reçu votre paiement : la commande ${reference} est confirmée.`,
      data.fulfillmentMode === "PICKUP"
        ? "Notre équipe vous contacte pour convenir du retrait."
        : "Notre équipe vous contacte pour convenir de la livraison.",
      "",
      "Articles :",
      ...itemsBlock(data),
      "",
      ...totalsBlock(data),
      "",
      contactLine(),
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** Notification à l'entreprise : commande payée, stock retiré. */
export function companyOrderPaidEmail(data: OrderSummaryInput, reference: string): EmailContent {
  return {
    subject: `Commande payée ${reference} — ${totalText(data)}`,
    body: [
      `La commande ${reference} (${data.contactName}) est payée : le stock a été retiré. À préparer.`,
      "",
      buildOrderSummaryLines(data, reference)
        .filter((l) => l.label !== "Articles" && l.label !== "À payer avant le")
        .map((l) => `- ${l.label} : ${l.value}`)
        .join("\n"),
      "",
      "Articles :",
      ...itemsBlock(data),
    ].join("\n"),
  };
}
