"use server";
// Action serveur « payer » (appelable depuis le navigateur). La logique est dans payments.ts.
// Le navigateur envoie seulement { kind, reference, token? } (validé par Zod) : le montant est relu en base,
// le compte vient de la session serveur. Renvoie l'adresse de la page de paiement hébergée de l'agrégateur.
// Types : `import type { StartPaymentResult } from "@/server/payments"`.
import { getCurrentProfile } from "@/lib/auth";
import { startPayment, type StartPaymentResult } from "./payments";

async function currentProfileOrNull() {
  try {
    return await getCurrentProfile();
  } catch {
    return null;
  }
}

export async function payNow(input: unknown): Promise<StartPaymentResult> {
  const profile = await currentProfileOrNull();
  return startPayment(input, {
    profileId: profile?.id ?? null,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "",
  });
}
