// Textes des emails liés aux réservations de cours (module pur). Français simple, aucun montant.
import { entreprise } from "@/content/contact";
import { formatDateTime } from "@/lib/format";
import { isSingleLineText } from "@/lib/validation";
import type { EmailContent } from "@/lib/quotes/emails";
import {
  buildBookingSummaryLines,
  courseLabel,
  sessionPlaceLabel,
  sessionSlotLabel,
  type BookingSummaryContext,
  type BookingSummaryInput,
} from "./summary";
import type { BookingSessionInfo } from "./types";

export type { EmailContent };

function greeting(name: string | undefined | null): string {
  const n = name?.trim();
  return n && isSingleLineText(n) ? `Bonjour ${n},` : "Bonjour,";
}

const contactLine = () =>
  `Une question ? WhatsApp : ${entreprise.whatsapp.display} — Téléphone : ${entreprise.phone.display}.`;

/** Notification à l'entreprise : toute la demande (message et adresse compris) + coordonnées du client. */
export function companyBookingEmail(
  data: BookingSummaryInput,
  reference: string,
  ctx: BookingSummaryContext = {},
  siteUrl?: string,
): EmailContent {
  return {
    subject: `Nouvelle réservation ${reference} — ${courseLabel(data.kind)}`,
    body: [
      `Nouvelle réservation de cours reçue sur le site (${reference}).`,
      "",
      buildBookingSummaryLines(data, reference, ctx)
        .map((l) => `- ${l.label} : ${l.value}`)
        .join("\n"),
      "",
      data.kind === "collectif"
        ? "La place est bloquée jusqu'à la date indiquée, puis libérée automatiquement si la réservation n'est pas confirmée."
        : "À confirmer avec le client (date, horaire, coach).",
      "Le client a accepté d'être recontacté.",
      ...(siteUrl ? [`Tableau de bord : ${siteUrl.replace(/\/+$/, "")}/admin`] : []),
    ].join("\n"),
  };
}

/**
 * Accusé de réception au client. Aucun texte libre saisi (message, adresse) : le formulaire ne doit pas servir
 * à faire envoyer un texte quelconque à une adresse quelconque. Aucun montant.
 */
export function clientBookingEmail(
  data: BookingSummaryInput,
  reference: string,
  ctx: BookingSummaryContext = {},
  options: { hasAccount?: boolean } = {},
): EmailContent {
  const session = data.kind === "collectif" ? ctx.session : null;
  const recap = [
    `- Référence : ${reference}`,
    `- Formule : ${courseLabel(data.kind)}`,
    ...(session ? [`- Créneau : ${sessionSlotLabel(session)}`] : []),
    ...(session && sessionPlaceLabel(session) ? [`- Lieu : ${sessionPlaceLabel(session)}`] : []),
    ...(!session && ctx.zoneName ? [`- Commune : ${ctx.zoneName}`] : []),
  ];
  const next = session
    ? [
        `Votre place est réservée${ctx.holdExpiresAt ? ` jusqu'au ${formatDateTime(ctx.holdExpiresAt)}` : ""}.`,
        "Notre équipe vous contacte pour confirmer l'inscription. Sans confirmation avant cette date, la place est libérée.",
      ]
    : ["Notre équipe vous contacte pour convenir de la date, de l'horaire et du coach."];

  return {
    subject: `Votre réservation ${reference} est bien reçue`,
    body: [
      greeting(data.contactName),
      "",
      `Nous avons bien reçu votre réservation de cours de roller. Votre référence : ${reference}.`,
      ...next,
      "",
      "En résumé :",
      ...recap,
      "",
      options.hasAccount
        ? "Retrouvez votre réservation dans votre espace client, rubrique « Mes réservations »."
        : "Vous pourrez retrouver votre réservation dans votre espace client si vous créez un compte avec cette adresse email.",
      "",
      contactLine(),
      "Merci de rappeler votre référence dans vos messages.",
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** Réservation enregistrée, telle que relue en base pour les emails de confirmation. */
export type StoredBookingInfo = {
  reference: string;
  contactName: string;
  courseName: string;
  session: BookingSessionInfo | null;
};

function storedRecap(b: StoredBookingInfo): string[] {
  return [
    `- Référence : ${b.reference}`,
    `- Formule : ${b.courseName}`,
    ...(b.session ? [`- Créneau : ${sessionSlotLabel(b.session)}`] : []),
    ...(b.session && sessionPlaceLabel(b.session) ? [`- Lieu : ${sessionPlaceLabel(b.session)}`] : []),
  ];
}

/** Confirmation au client (paiement confirmé par le webhook, ou confirmation par l'entreprise). */
export function clientBookingConfirmedEmail(b: StoredBookingInfo): EmailContent {
  return {
    subject: `Votre réservation ${b.reference} est confirmée`,
    body: [
      greeting(b.contactName),
      "",
      `Votre réservation ${b.reference} est confirmée. À bientôt sur les rollers !`,
      "",
      ...storedRecap(b),
      "",
      contactLine(),
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** Notification à l'entreprise : réservation confirmée. */
export function companyBookingConfirmedEmail(b: StoredBookingInfo): EmailContent {
  return {
    subject: `Réservation confirmée ${b.reference} — ${b.courseName}`,
    body: [`La réservation ${b.reference} (${b.contactName}) est confirmée.`, "", ...storedRecap(b)].join("\n"),
  };
}
