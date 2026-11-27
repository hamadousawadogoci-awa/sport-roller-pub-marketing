// Types partagés des réservations de cours (serveur ↔ formulaires ↔ espace client). Aucun champ interne.
import type { courseKinds } from "@/lib/validation";
import type { BookingStatusValue } from "./status";
import type { BookingSummary } from "./summary";

export type BookingKind = (typeof courseKinds)[number];

/** Créneau collectif à venir, tel qu'affiché au public (jamais la liste des participants). Dates en ISO 8601 (UTC). */
export type GroupSession = {
  id: string;
  startsAt: string;
  endsAt: string;
  zoneSlug: string | null;
  zoneName: string | null;
  location: string | null;
  levelName: string | null;
  capacity: number;
  seatsLeft: number;
};

/** Infos d'un créneau utilisées par le résumé et les emails. */
export type BookingSessionInfo = {
  startsAt: Date | string;
  endsAt: Date | string;
  zoneName: string | null;
  location: string | null;
  levelName: string | null;
};

/**
 * Codes d'erreur de createBooking :
 * VALIDATION (voir `errors` par champ), FULL (créneau complet), UNAVAILABLE (créneau passé, annulé ou inconnu ;
 * formule indisponible), DUPLICATE (ce téléphone a déjà une place sur ce créneau), ZONE (commune non desservie),
 * RATE_LIMIT (trop de demandes), SPAM (robot présumé), TECHNICAL (problème serveur).
 */
export type BookingErrorCode = "VALIDATION" | "FULL" | "UNAVAILABLE" | "DUPLICATE" | "ZONE" | "RATE_LIMIT" | "SPAM" | "TECHNICAL";

export type CreateBookingResult =
  | {
      ok: true;
      /** Ex. RS-2026-0001 */
      reference: string;
      status: "PENDING_PAYMENT";
      /** Cours en groupe : fin du blocage de la place (ISO 8601) ; null pour les autres formules. */
      holdExpiresAt: string | null;
      summary: BookingSummary;
      /** Paiement en ligne proposé (cours en groupe, agrégateur configuré). */
      onlinePayment?: boolean;
      /** Lien de paiement signé pour un client sans compte (à garder en mémoire seulement, jamais dans l'URL). */
      payToken?: string;
    }
  | {
      ok: false;
      code: BookingErrorCode;
      /** Erreurs par champ du formulaire (noms des champs de bookingRequestSchema), message en français. */
      errors?: Record<string, string>;
      /** Message général en français, à afficher au-dessus du formulaire. */
      message?: string;
    };

/** Réservation vue par son propriétaire (espace client). Dates en ISO 8601. */
export type ClientBooking = {
  reference: string;
  status: BookingStatusValue;
  statusLabel: string;
  createdAt: string;
  courseName: string;
  courseSlug: string;
  levelName: string | null;
  zoneName: string | null;
  participantName: string;
  participantAge: number | null;
  address: string | null;
  preferredDate: string | null;
  notes: string | null;
  /** Fin du blocage de la place, seulement si la réservation est encore en attente. */
  holdExpiresAt: string | null;
  session: { startsAt: string; endsAt: string; location: string | null; zoneName: string | null } | null;
};
