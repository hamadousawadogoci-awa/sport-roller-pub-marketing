"use server";
// Action serveur « répondre au devis » (appelable depuis le navigateur). La logique est dans quote-decisions.ts.
// Le navigateur envoie seulement { reference, decision, token?, reason? } (validé par Zod, strict) ;
// le compte vient de la session serveur, le prix est relu en base. Aucun paiement ici.
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { deliverNotifications } from "./notifications";
import { decideQuote } from "./quote-decisions";

async function currentProfileOrNull() {
  try {
    return await getCurrentProfile();
  } catch {
    return null;
  }
}

export type RespondToQuoteResult = { ok: true; message: string } | { ok: false; message: string };

export async function respondToQuote(input: unknown): Promise<RespondToQuoteResult> {
  const profile = await currentProfileOrNull();
  const result = await decideQuote(input, {
    profileId: profile?.id ?? null,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
  if (!result.ok) return { ok: false, message: result.message };

  // Emails envoyés après la réponse : un souci d'envoi ne bloque pas la décision.
  const ids = result.notificationIds;
  after(() => deliverNotifications(ids));
  revalidatePath("/compte", "layout");
  revalidatePath("/admin/devis", "layout");
  return { ok: true, message: result.message };
}
