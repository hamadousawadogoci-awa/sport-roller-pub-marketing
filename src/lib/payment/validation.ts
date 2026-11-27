// Validation Zod de la demande « payer » envoyée par le navigateur (CLAUDE.md §8).
// Le navigateur désigne seulement QUOI payer (type + référence) et, sans compte, la preuve qu'il en est l'auteur.
// Aucun montant n'est accepté : tout champ inconnu (ex. « amount ») est ignoré, le prix est relu en base.
import { z } from "zod";
import { isBookingReference } from "@/lib/bookings/reference";
import { isGuestTokenFormat } from "@/lib/quotes/guest-token";
import { isQuoteReference } from "@/lib/quotes/reference";
import { isOrderReference } from "@/lib/shop/reference";

export const payTargetKinds = ["order", "booking", "quote"] as const;
export type PayTargetKind = (typeof payTargetKinds)[number];

const referenceCheck: Record<PayTargetKind, (v: string) => boolean> = {
  order: isOrderReference,
  booking: isBookingReference,
  quote: isQuoteReference,
};

export const payRequestSchema = z
  .object({
    kind: z.enum(payTargetKinds, "Objet à payer inconnu."),
    reference: z.string().trim().max(24, "Référence invalide.").toUpperCase(),
    /** Lien de paiement sans compte (commande / réservation) ou jeton de suivi du devis. */
    token: z.string().trim().min(1).max(200).optional(),
  })
  .refine((v) => referenceCheck[v.kind](v.reference), { message: "Référence invalide.", path: ["reference"] })
  .refine((v) => v.kind !== "quote" || v.token === undefined || isGuestTokenFormat(v.token), {
    message: "Lien de suivi invalide.",
    path: ["token"],
  });

export type PayRequest = z.output<typeof payRequestSchema>;
