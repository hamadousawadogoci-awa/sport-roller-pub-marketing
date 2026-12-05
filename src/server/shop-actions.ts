"use server";
// Actions serveur de la boutique (appelables depuis le navigateur). La logique est dans orders.ts.
// Le navigateur n'envoie que des identifiants de variantes et des quantités : prix, libellés, totaux et statut
// sont toujours recalculés côté serveur depuis la base (CLAUDE.md §7 règle 2).
// Types utiles aux pages : `import type { PriceCartResult, CreateOrderResult } from "@/lib/shop/types"`
// (un fichier "use server" ne doit exporter que des fonctions async).
import { headers } from "next/headers";
import { after } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { isOnlinePaymentEnabled, paymentLinkSecret } from "@/lib/payment/config";
import { createPayToken } from "@/lib/payment/pay-token";
import { clientIpFromHeaders } from "@/lib/quotes/request-guards";
import type { CreateOrderResult, PriceCartResult } from "@/lib/shop/types";
import { deliverNotifications } from "./notifications";
import { priceCartItems, submitOrderRequest } from "./orders";

async function currentProfileOrNull() {
  try {
    return await getCurrentProfile();
  } catch {
    return null;
  }
}

/**
 * Recalcule le panier : `items` = [{ variantId, quantity }] (1 à 20 lignes, quantité 1 à 20).
 * Renvoie les lignes avec prix lus en base, quantités ramenées au stock, `issues` en français et le sous-total.
 */
export async function priceCart(items: unknown): Promise<PriceCartResult> {
  return priceCartItems(items);
}

/**
 * Enregistre une commande (PENDING_PAYMENT). Renvoie la référence (ex. CMD-2026-0001), les totaux et le résumé ;
 * ou { ok: false, code, errors?, message?, items? } en français. Le stock n'est retiré qu'au paiement confirmé.
 */
export async function createOrder(input: unknown): Promise<CreateOrderResult> {
  const [h, profile] = await Promise.all([headers(), currentProfileOrNull()]);
  const result = await submitOrderRequest(input, {
    ip: clientIpFromHeaders(h),
    profileId: profile?.id ?? null,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
  if (!result.ok) {
    return { ok: false, code: result.code, errors: result.errors, message: result.message, items: result.items };
  }
  // Emails envoyés après la réponse : un souci d'envoi ne bloque ni ne fait échouer la commande (règle n° 8).
  const ids = result.notificationIds ?? [];
  after(() => deliverNotifications(ids));
  // Paiement en ligne (étape 8) : seulement si l'agrégateur est configuré et le total définitif (livraison chiffrée).
  // Sans compte, il faut PAYMENT_LINK_SECRET pour signer le lien de paiement.
  const secret = paymentLinkSecret();
  const onlinePayment = isOnlinePaymentEnabled() && !result.deliveryFeePending && !result.priceToConfirm && (Boolean(profile) || Boolean(secret));
  return {
    ok: true,
    reference: result.reference,
    status: result.status,
    subtotal: result.subtotal,
    deliveryFee: result.deliveryFee,
    totalAmount: result.totalAmount,
    deliveryFeePending: result.deliveryFeePending,
    expiresAt: result.expiresAt,
    priceToConfirm: result.priceToConfirm,
    summary: result.summary,
    onlinePayment,
    ...(onlinePayment && !profile && secret ? { payToken: createPayToken("order", result.reference, secret) } : {}),
  };
}
