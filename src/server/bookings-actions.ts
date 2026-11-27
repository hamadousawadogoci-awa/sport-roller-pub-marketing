"use server";
// Action serveur des réservations de cours (appelable depuis le navigateur). La logique est dans bookings.ts.
// Entrées validées par Zod côté serveur ; aucun montant ni statut accepté du navigateur.
import { headers } from "next/headers";
import { after } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { isOnlinePaymentEnabled, paymentLinkSecret } from "@/lib/payment/config";
import { createPayToken } from "@/lib/payment/pay-token";
import { clientIpFromHeaders } from "@/lib/quotes/request-guards";
import type { CreateBookingResult } from "@/lib/bookings/types";
import { submitBookingRequest } from "./bookings";
import { deliverNotifications } from "./notifications";

// Types utiles au formulaire : `import type { CreateBookingResult } from "@/lib/bookings/types"`
// (un fichier "use server" ne doit exporter que des fonctions async).

async function currentProfileOrNull() {
  try {
    return await getCurrentProfile();
  } catch {
    return null;
  }
}

/**
 * Envoie une réservation de cours. Renvoie la référence (ex. RS-2026-0001), le résumé et, pour un cours en groupe,
 * la fin du blocage de la place ; ou { ok: false, code, errors?, message? } en français.
 */
export async function createBooking(input: unknown): Promise<CreateBookingResult> {
  const [h, profile] = await Promise.all([headers(), currentProfileOrNull()]);
  const result = await submitBookingRequest(input, {
    ip: clientIpFromHeaders(h),
    profileId: profile?.id ?? null,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
  if (!result.ok) return { ok: false, code: result.code, errors: result.errors, message: result.message };

  // Emails envoyés après la réponse : un souci d'envoi ne bloque ni ne fait échouer la réservation (règle n° 8).
  const ids = result.notificationIds ?? [];
  after(() => deliverNotifications(ids));
  // Paiement en ligne (étape 8) : cours en groupe seulement (créneau avec place bloquée), agrégateur configuré.
  // Sans compte, il faut PAYMENT_LINK_SECRET pour signer le lien de paiement.
  const secret = paymentLinkSecret();
  const onlinePayment = isOnlinePaymentEnabled() && result.holdExpiresAt !== null && (Boolean(profile) || Boolean(secret));
  return {
    ok: true,
    reference: result.reference,
    status: result.status,
    holdExpiresAt: result.holdExpiresAt,
    summary: result.summary,
    onlinePayment,
    ...(onlinePayment && !profile && secret ? { payToken: createPayToken("booking", result.reference, secret) } : {}),
  };
}
