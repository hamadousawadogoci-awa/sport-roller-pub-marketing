// Textes des emails liés aux devis (module pur). En français simple, sans aucun prix.
import { entreprise } from "@/content/contact";
import { isoDayToDate } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { isSingleLineText } from "@/lib/validation";
import { buildQuoteSummaryLines, serviceLabel, zonesLabel, type QuoteSummaryInput } from "./summary";

export type EmailContent = { subject: string; body: string };

function linesText(data: QuoteSummaryInput, reference: string): string {
  return buildQuoteSummaryLines(data, reference)
    .map((l) => `- ${l.label} : ${l.value}`)
    .join("\n");
}

/** Notification à l'entreprise (adresse interne) : tout le brief, texte libre compris, + les coordonnées du client. */
export function companyQuoteEmail(data: QuoteSummaryInput, reference: string, siteUrl?: string): EmailContent {
  return {
    subject: `Nouvelle demande de devis ${reference} — ${data.name}`,
    body: [
      `Nouvelle demande de devis reçue sur le site (${reference}).`,
      "",
      linesText(data, reference),
      "",
      "Le client a accepté d'être recontacté.",
      ...(siteUrl ? [`Tableau de bord : ${siteUrl}/admin`] : []),
    ].join("\n"),
  };
}

/** Options de l'accusé de réception client. */
export type ClientEmailOptions = {
  /** Le client a un compte (demande envoyée connecté) : il retrouve le détail dans son espace. */
  hasAccount?: boolean;
};

/**
 * Accusé de réception au client : référence, prestation, communes et date souhaitée seulement.
 * AUCUN texte libre saisi dans le formulaire (message, entreprise, « autre lieu ») : un robot ne doit pas pouvoir
 * se servir de ce formulaire pour faire envoyer son propre texte à une adresse quelconque. Le nom n'apparaît
 * que s'il tient sur une seule ligne. Aucun prix (le devis viendra ensuite).
 * `trackingUrl` (lien secret de suivi sans compte) : à ne passer QUE pour le texte envoyé immédiatement,
 * jamais pour le texte enregistré en base (le jeton n'est jamais stocké en clair).
 */
export function clientQuoteEmail(
  data: QuoteSummaryInput,
  reference: string,
  trackingUrl?: string,
  options: ClientEmailOptions = {},
): EmailContent {
  const name = data.name?.trim();
  const greeting = name && isSingleLineText(name) ? `Bonjour ${name},` : "Bonjour,";
  const recap = [
    `- Référence : ${reference}`,
    `- Prestation : ${serviceLabel(data.serviceSlug)}`,
    `- Communes : ${data.zones.length ? zonesLabel(data.zones) : "lieu précisé dans votre demande"}`,
    ...(data.desiredDate ? [`- Date souhaitée : ${formatDate(isoDayToDate(data.desiredDate))}`] : []),
  ];
  const details = trackingUrl
    ? "Les détails de votre demande sont visibles via votre lien de suivi ci-dessus."
    : options.hasAccount
      ? "Les détails de votre demande sont visibles dans votre espace client, rubrique « Mes devis »."
      : "Les détails de votre demande sont visibles via le lien de suivi affiché à l'écran après l'envoi, ou dans votre espace client si vous créez un compte avec cette adresse email.";

  return {
    subject: `Votre demande de devis ${reference} est bien reçue`,
    body: [
      greeting,
      "",
      `Nous avons bien reçu votre demande de devis. Votre référence : ${reference}.`,
      "Notre équipe l'étudie et vous recontacte pour vous proposer un prix. Aucun paiement n'est demandé à ce stade.",
      "",
      ...(trackingUrl
        ? [
            "Suivez l'état de votre demande avec ce lien personnel (toute personne qui a ce lien peut voir l'état de la demande, ne le partagez pas) :",
            trackingUrl,
            "",
          ]
        : []),
      "En résumé :",
      ...recap,
      "",
      details,
      "",
      `Une question ? WhatsApp : ${entreprise.whatsapp.display} — Téléphone : ${entreprise.phone.display}.`,
      "Merci de rappeler votre référence dans vos messages.",
      "",
      entreprise.nom,
    ].join("\n"),
  };
}
