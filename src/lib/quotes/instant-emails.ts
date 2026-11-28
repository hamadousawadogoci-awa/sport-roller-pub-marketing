// Emails du devis instantané (/pub/devis). Module pur, français simple. Montants relus en base.
import { entreprise } from "@/content/contact";
import { formatFCFA, formatPhoneCI } from "@/lib/format";
import { isSingleLineText } from "@/lib/validation";
import type { EmailContent } from "./emails";
import { instantRecapLines, recapText, type InstantDetails } from "./instant-details";
import { instantPrestationLabels } from "./instant-schema";

export type InstantEmailInfo = {
  reference: string;
  details: InstantDetails;
  zones: string[];
  otherLocation: string | null;
  desiredDate: string | Date | null;
  message: string | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
};

function greeting(name: string): string {
  const n = name.trim();
  return n && isSingleLineText(n) ? `Bonjour ${n},` : "Bonjour,";
}

const contactLine = () => `Une question ? WhatsApp : ${entreprise.whatsapp.display} — Téléphone : ${entreprise.phone.display}.`;

function recap(i: InstantEmailInfo, depositPaid = false): string {
  return recapText(
    instantRecapLines(i.details, { zones: i.zones, otherLocation: i.otherLocation, desiredDate: i.desiredDate, message: i.message, depositPaid }),
  );
}

function contactBlock(i: InstantEmailInfo): string {
  return [`Nom : ${i.contactName}`, `Téléphone : ${formatPhoneCI(i.contactPhone)}`, `Email : ${i.contactEmail}`].join("\n");
}

/** Au client, à l'enregistrement de la demande (avant paiement). */
export function clientInstantRequestEmail(i: InstantEmailInfo, links: { trackingUrl?: string } = {}): EmailContent {
  const indicative = i.details.priceIsIndicative;
  return {
    subject: `Votre demande ${i.reference} — ${instantPrestationLabels[i.details.prestation]}`,
    body: [
      greeting(i.contactName),
      "",
      `Nous avons bien enregistré votre demande ${i.reference}.`,
      "",
      recap(i),
      "",
      indicative
        ? "Notre équipe vous recontacte pour confirmer le prix de votre caravane. Aucun paiement n'est demandé à ce stade."
        : "Votre créneau sera réservé dès le paiement de l'acompte. Si le paiement n'a pas abouti, vous pouvez réessayer à tout moment : votre demande reste enregistrée.",
      ...(links.trackingUrl ? ["", `Suivre votre demande${indicative ? "" : " ou payer l'acompte"} : ${links.trackingUrl}`] : []),
      "",
      contactLine(),
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** À l'entreprise, à l'enregistrement de la demande. */
export function companyInstantRequestEmail(i: InstantEmailInfo, siteUrl?: string): EmailContent {
  const indicative = i.details.priceIsIndicative;
  return {
    subject: `Nouvelle demande ${i.reference} — ${instantPrestationLabels[i.details.prestation]}${indicative ? " (prix à confirmer)" : " (acompte en attente)"}`,
    body: [
      `Nouvelle demande depuis le devis en ligne : ${i.reference}.`,
      indicative ? "Prix à confirmer par l'équipe (caravane : prix « à partir de »)." : "Le client va payer l'acompte en ligne ; vous recevrez un email à la confirmation du paiement.",
      "",
      recap(i),
      "",
      contactBlock(i),
      ...(siteUrl ? ["", `Fiche : ${siteUrl.replace(/\/+$/, "")}/admin/devis/${i.reference}`] : []),
    ].join("\n"),
  };
}

/** Au client : acompte payé (confirmé par le webhook) → réservation confirmée. */
export function clientInstantConfirmedEmail(i: InstantEmailInfo, paymentReference: string): EmailContent {
  return {
    subject: `Réservation confirmée ${i.reference}`,
    body: [
      greeting(i.contactName),
      "",
      `Votre acompte est bien reçu : votre réservation ${i.reference} est confirmée.`,
      `Référence du paiement : ${paymentReference}`,
      "",
      recap(i, true),
      "",
      "Notre équipe vous contacte pour préparer votre campagne.",
      "",
      contactLine(),
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** À l'entreprise : acompte payé → réservation confirmée. */
export function companyInstantConfirmedEmail(i: InstantEmailInfo, paymentReference: string, amount: number): EmailContent {
  return {
    subject: `Réservation confirmée ${i.reference} — acompte payé`,
    body: [
      `Acompte payé en ligne pour ${i.reference} (paiement ${paymentReference}, ${formatFCFA(amount)}). La réservation est confirmée.`,
      "",
      recap(i, true),
      "",
      contactBlock(i),
    ].join("\n"),
  };
}
