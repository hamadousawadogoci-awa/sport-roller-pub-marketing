// Réponse du client à un devis chiffré : accepter (PRICED → ACCEPTED) ou refuser (PRICED → REJECTED).
// Module pur (sans base) : validation Zod de l'entrée, règles d'affichage des boutons, textes des emails.
// Aucun montant n'est accepté depuis le navigateur : le prix est relu en base par le serveur.
import { z } from "zod";
import { entreprise } from "@/content/contact";
import { formatFCFA } from "@/lib/format";
import { isPayableAmount } from "@/lib/payment/amount";
import { isGuestTokenFormat } from "@/lib/quotes/guest-token";
import { QUOTE_REFERENCE_PATTERN } from "@/lib/quotes/reference";
import { canTransition, type QuoteStatusValue } from "@/lib/quotes/status";
import { isSingleLineText } from "@/lib/validation";
import type { EmailContent } from "@/lib/quotes/emails";

export const QUOTE_DECISIONS = ["accept", "reject"] as const;
export type QuoteDecision = (typeof QUOTE_DECISIONS)[number];

/** Motif facultatif d'un refus par le client (texte libre court, envoyé seulement à l'entreprise). */
export const CLIENT_REJECT_REASON_MAX = 500;

/**
 * Entrée de l'action « répondre au devis ». `.strict()` : tout champ en plus (montant, statut…) est refusé.
 * `token` : lien secret de suivi (visiteur sans compte) ; sans lui, la session serveur fait foi.
 */
export const quoteDecisionSchema = z
  .object({
    reference: z.string().trim().regex(QUOTE_REFERENCE_PATTERN, "Référence invalide."),
    decision: z.enum(QUOTE_DECISIONS),
    token: z
      .string()
      .refine((v) => isGuestTokenFormat(v), "Lien de suivi invalide.")
      .optional(),
    reason: z
      .string()
      .trim()
      .max(CLIENT_REJECT_REASON_MAX, `${CLIENT_REJECT_REASON_MAX} caractères au maximum.`)
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .strict()
  .refine((d) => d.decision === "reject" || d.reason === undefined, { message: "Pas de motif pour une acceptation.", path: ["reason"] });

export type QuoteDecisionInput = z.infer<typeof quoteDecisionSchema>;

/** Vrai si la date de validité du devis est dépassée (Abidjan = UTC+0). */
export function isQuoteExpired(validUntil: Date | null | undefined, now: Date = new Date()): boolean {
  return Boolean(validUntil && validUntil.getTime() <= now.getTime());
}

/** Statut visé par la décision du client. */
export function decisionTarget(decision: QuoteDecision): QuoteStatusValue {
  return decision === "accept" ? "ACCEPTED" : "REJECTED";
}

export type DecisionCheck = { ok: true } | { ok: false; code: "NOT_PENDING" | "EXPIRED" | "NO_PRICE"; message: string };

/**
 * Règles métier de la réponse du client (relues côté serveur, sur la ligne verrouillée) :
 * - seul un devis au statut PRICED attend une réponse (transition « client » de status.ts) ;
 * - accepter exige un prix valide et un devis encore dans sa période de validité ;
 * - refuser reste possible même après la date de validité.
 */
export function checkClientDecision(
  quote: { status: QuoteStatusValue; pricedAmount: number | null; validUntil: Date | null },
  decision: QuoteDecision,
  now: Date = new Date(),
): DecisionCheck {
  if (!canTransition(quote.status, decisionTarget(decision), "client")) {
    return { ok: false, code: "NOT_PENDING", message: "Ce devis n'attend plus de réponse. Rechargez la page." };
  }
  if (decision === "accept") {
    if (!isPayableAmount(quote.pricedAmount)) {
      return { ok: false, code: "NO_PRICE", message: "Le prix de ce devis est incomplet. Écrivez-nous pour le finaliser." };
    }
    if (isQuoteExpired(quote.validUntil, now)) {
      return { ok: false, code: "EXPIRED", message: "La validité de ce devis est dépassée. Écrivez-nous pour le mettre à jour." };
    }
  }
  return { ok: true };
}

/** Affichage des boutons « Accepter / Refuser » : devis chiffré, prix visible, encore valable. */
export function showDecisionButtons(status: QuoteStatusValue, price: number | null, validUntil: Date | null, now: Date = new Date()): boolean {
  return status === "PRICED" && price !== null && !isQuoteExpired(validUntil, now);
}

/** Affichage du bouton « Payer » : devis accepté, prix visible, encore valable (startPayment revérifie tout). */
export function showQuotePayButton(status: QuoteStatusValue, price: number | null, validUntil: Date | null, now: Date = new Date()): boolean {
  return status === "ACCEPTED" && price !== null && !isQuoteExpired(validUntil, now);
}

/** Motif enregistré en base pour un refus du client (préfixé pour le distinguer d'un refus de l'entreprise). */
export function clientRejectionReason(reason: string | undefined): string {
  return reason ? `Refusé par le client : ${reason}` : "Refusé par le client";
}

// ─── Emails ─────────────────────────────────────────────────────────────────
export type QuoteDecisionInfo = {
  reference: string;
  contactName: string;
  serviceName: string | null;
  amount: number | null;
  /** Motif saisi par le client (refus seulement) : JAMAIS repris dans l'email au client. */
  reason?: string;
};

function greeting(name: string | null | undefined): string {
  const n = name?.trim();
  return n && isSingleLineText(n) ? `Bonjour ${n},` : "Bonjour,";
}

const contactLine = () => `Une question ? WhatsApp : ${entreprise.whatsapp.display} — Téléphone : ${entreprise.phone.display}.`;

/**
 * Confirmation au client. Aucun texte libre saisi par le client (motif) ni lien secret :
 * le formulaire ne doit pas pouvoir servir à faire envoyer un texte arbitraire.
 */
export function clientQuoteDecisionEmail(decision: QuoteDecision, q: QuoteDecisionInfo): EmailContent {
  const service = q.serviceName ? [`Prestation : ${q.serviceName}`] : [];
  if (decision === "accept") {
    return {
      subject: `Devis ${q.reference} accepté`,
      body: [
        greeting(q.contactName),
        "",
        `Vous avez accepté le devis ${q.reference}${q.amount !== null ? ` d'un montant de ${formatFCFA(q.amount)}` : ""}.`,
        ...service,
        "",
        "Vous pouvez maintenant le régler en ligne (Mobile Money ou carte) depuis votre espace client, rubrique « Mes devis », ou depuis votre lien de suivi.",
        "Votre commande sera confirmée dès réception du paiement.",
        "",
        contactLine(),
        "",
        entreprise.nom,
      ].join("\n"),
    };
  }
  return {
    subject: `Devis ${q.reference} refusé`,
    body: [
      greeting(q.contactName),
      "",
      `Nous avons bien noté que vous ne donnez pas suite au devis ${q.reference}. Aucun paiement ne vous sera demandé.`,
      ...service,
      "",
      "Si vous changez d'avis ou souhaitez un autre devis, écrivez-nous en rappelant votre référence.",
      "",
      contactLine(),
      "",
      entreprise.nom,
    ].join("\n"),
  };
}

/** Notification à l'entreprise (adresse interne) : décision du client, avec le motif éventuel. */
export function companyQuoteDecisionEmail(decision: QuoteDecision, q: QuoteDecisionInfo, siteUrl?: string): EmailContent {
  const amount = q.amount !== null ? ` — ${formatFCFA(q.amount)}` : "";
  const admin = siteUrl ? [`Tableau de bord : ${siteUrl}/admin/devis/${encodeURIComponent(q.reference)}`] : [];
  const service = q.serviceName ? [`Prestation : ${q.serviceName}`] : [];
  if (decision === "accept") {
    return {
      subject: `Devis accepté ${q.reference}${amount}`,
      body: [
        `Le client ${q.contactName} a accepté le devis ${q.reference}${amount}.`,
        ...service,
        "Le paiement en ligne lui est maintenant proposé ; le devis passera à « Payé » à la confirmation du paiement.",
        ...admin,
      ].join("\n"),
    };
  }
  return {
    subject: `Devis refusé par le client ${q.reference}`,
    body: [
      `Le client ${q.contactName} a refusé le devis ${q.reference}${amount}.`,
      ...service,
      `Motif : ${q.reason ?? "non précisé"}`,
      ...admin,
    ].join("\n"),
  };
}
