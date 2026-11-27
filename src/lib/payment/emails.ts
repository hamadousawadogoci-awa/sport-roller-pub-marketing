// Textes des emails liés au paiement en ligne (module pur, français simple). Montants lus en base, en FCFA.
// Les confirmations de commande boutique et de réservation existent déjà (shop/emails.ts, bookings/emails.ts) :
// ici, seulement le devis payé, le paiement non abouti et les alertes internes (remboursement à prévoir…).
import { entreprise } from "@/content/contact";
import { formatFCFA } from "@/lib/format";
import { isSingleLineText } from "@/lib/validation";
import type { EmailContent } from "@/lib/quotes/emails";

export type { EmailContent };

function greeting(name: string | null | undefined): string {
  const n = name?.trim();
  return n && isSingleLineText(n) ? `Bonjour ${n},` : "Bonjour,";
}

const contactLine = () =>
  `Une question ? WhatsApp : ${entreprise.whatsapp.display} — Téléphone : ${entreprise.phone.display}.`;

export type QuotePaidInfo = {
  quoteReference: string;
  paymentReference: string;
  contactName: string;
  serviceName: string | null;
  amount: number;
};

/** Confirmation au client : devis payé (paiement confirmé par le webhook de l'agrégateur). */
export function clientQuotePaidEmail(q: QuotePaidInfo): EmailContent {
  return {
    subject: `Paiement reçu — devis ${q.quoteReference}`,
    body: [
      greeting(q.contactName),
      "",
      `Nous avons bien reçu votre paiement de ${formatFCFA(q.amount)} pour le devis ${q.quoteReference}.`,
      ...(q.serviceName ? [`Prestation : ${q.serviceName}`] : []),
      `Référence du paiement : ${q.paymentReference}`,
      "",
      "Notre équipe vous recontacte pour organiser la suite de votre campagne.",
      "",
      contactLine(),
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** Notification à l'entreprise : devis payé. */
export function companyQuotePaidEmail(q: QuotePaidInfo): EmailContent {
  return {
    subject: `Devis payé ${q.quoteReference} — ${formatFCFA(q.amount)}`,
    body: [
      `Le devis ${q.quoteReference} (${q.contactName}) a été payé en ligne : ${formatFCFA(q.amount)}.`,
      ...(q.serviceName ? [`Prestation : ${q.serviceName}`] : []),
      `Référence du paiement : ${q.paymentReference}`,
    ].join("\n"),
  };
}

/** Au client : paiement non abouti (échec ou annulation chez l'agrégateur). Aucun montant débité. */
export function clientPaymentFailedEmail(p: { objectReference: string; paymentReference: string; contactName: string | null }): EmailContent {
  return {
    subject: `Paiement non abouti — ${p.objectReference}`,
    body: [
      greeting(p.contactName),
      "",
      `Votre paiement pour ${p.objectReference} n'a pas abouti (référence ${p.paymentReference}).`,
      "Aucun montant n'a été confirmé de notre côté. Vous pouvez réessayer depuis le site, ou nous écrire sur WhatsApp.",
      "",
      contactLine(),
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** Motifs d'alerte interne : un paiement demande une action de l'entreprise. */
export type PaymentReviewReason =
  | "AMOUNT_MISMATCH"
  | "INSUFFICIENT_STOCK"
  | "ORDER_CANCELLED"
  | "SEAT_UNAVAILABLE"
  | "QUOTE_NOT_PAYABLE"
  | "DOUBLE_PAYMENT"
  | "TARGET_NOT_FOUND";

const reviewTexts: Record<PaymentReviewReason, string> = {
  AMOUNT_MISMATCH:
    "Le montant ou la devise annoncés par l'agrégateur ne correspondent pas au montant attendu. Le paiement n'a PAS été validé. Vérifier la transaction dans le tableau de bord de l'agrégateur.",
  INSUFFICIENT_STOCK:
    "Paiement reçu, mais le stock ne suffit plus pour au moins un article : la commande n'a pas été validée. Contacter le client (remboursement ou article de remplacement).",
  ORDER_CANCELLED: "Paiement reçu pour une commande annulée : remboursement à prévoir.",
  SEAT_UNAVAILABLE:
    "Paiement reçu, mais la place n'a pas pu être confirmée (créneau complet, annulé ou passé, ou réservation annulée). Contacter le client (autre créneau ou remboursement).",
  QUOTE_NOT_PAYABLE: "Paiement reçu pour un devis qui n'est plus au statut « Accepté » : vérifier et contacter le client.",
  DOUBLE_PAYMENT: "Ce paiement s'ajoute à un paiement déjà confirmé pour le même objet : remboursement probable du doublon.",
  TARGET_NOT_FOUND: "Paiement reçu, mais l'objet payé est introuvable : vérifier dans le tableau de bord de l'agrégateur.",
};

/** Alerte à l'entreprise : action manuelle nécessaire (remboursement, vérification). */
export function companyPaymentAlertEmail(p: {
  reason: PaymentReviewReason;
  paymentReference: string;
  objectReference: string;
  amount: number;
  providerTransactionId: string | null;
}): EmailContent {
  return {
    subject: `À vérifier : paiement ${p.paymentReference} (${p.objectReference})`,
    body: [
      reviewTexts[p.reason],
      "",
      `- Paiement : ${p.paymentReference}`,
      `- Objet : ${p.objectReference}`,
      `- Montant attendu : ${formatFCFA(p.amount)}`,
      ...(p.providerTransactionId ? [`- Transaction chez l'agrégateur : ${p.providerTransactionId}`] : []),
    ].join("\n"),
  };
}
