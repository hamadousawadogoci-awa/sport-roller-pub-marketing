"use server";
// Actions serveur des devis (appelables depuis le navigateur). La logique est dans quote-requests.ts.
// Entrées validées par Zod côté serveur ; aucun montant accepté ; aucun paiement (prestations sur devis).
import { headers } from "next/headers";
import { after } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { formatPhoneCI } from "@/lib/format";
import { deliverNotifications } from "./notifications";
import { clientIpFromHeaders } from "@/lib/quotes/request-guards";
import { submitQuoteRequest, type CreateQuoteResult, type QuotePrefill } from "./quote-requests";

// Types utiles aux formulaires : `import type { CreateQuoteResult, QuotePrefill } from "@/server/quote-requests"`
// (un fichier "use server" ne doit exporter que des fonctions async).

async function currentProfileOrNull() {
  try {
    return await getCurrentProfile();
  } catch {
    return null;
  }
}

/**
 * Envoie une demande de devis. Renvoie la référence (ex. DV-2026-0001) et le résumé, ou des erreurs en français.
 * Visiteur sans compte : renvoie aussi `trackingPath` (lien secret de suivi), une seule fois.
 */
export async function createQuoteRequest(input: unknown): Promise<CreateQuoteResult> {
  const [h, profile] = await Promise.all([headers(), currentProfileOrNull()]);
  const result = await submitQuoteRequest(input, {
    ip: clientIpFromHeaders(h),
    profileId: profile?.id ?? null,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
  if (!result.ok) return { ok: false, errors: result.errors, message: result.message };

  // Emails envoyés après la réponse : un souci d'envoi ne bloque ni ne fait échouer la demande.
  const ids = result.notificationIds ?? [];
  const overrides = result.emailOverrides;
  after(() => deliverNotifications(ids, overrides));
  return {
    ok: true,
    reference: result.reference,
    summary: result.summary,
    ...(result.trackingPath ? { trackingPath: result.trackingPath } : {}),
  };
}

/** Coordonnées du client connecté pour préremplir le formulaire (appelée après chargement : pages statiques). */
export async function getQuotePrefill(): Promise<QuotePrefill | null> {
  const profile = await currentProfileOrNull();
  if (!profile) return null;
  return {
    name: profile.fullName,
    phone: profile.phone ? formatPhoneCI(profile.phone) : "",
    email: profile.email.toLowerCase(),
  };
}
