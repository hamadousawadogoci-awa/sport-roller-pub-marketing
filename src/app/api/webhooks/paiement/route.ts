// Webhook de l'agrégateur de paiement (étape 8) — SEUL endroit où un paiement devient confirmé (règle n° 4).
// URL à déclarer chez SasPay (tableau de bord → Développeur → Webhooks) : <NEXT_PUBLIC_SITE_URL>/api/webhooks/paiement
// avec au minimum les événements transaction.success, transaction.failed et transaction.cancelled.
// Le corps est lu BRUT (octets exacts) pour vérifier la signature ; toute la logique est dans src/server/payments.ts.
import { after } from "next/server";
import { deliverNotifications } from "@/server/notifications";
import { handlePaymentWebhook } from "@/server/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Un webhook de paiement fait quelques kilo-octets : au-delà, refus sans lecture complète. */
const MAX_BODY_BYTES = 64 * 1024;

export async function POST(request: Request): Promise<Response> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return Response.json({ error: "payload_too_large" }, { status: 413 });
  const rawBody = Buffer.from(await request.arrayBuffer());
  if (rawBody.length > MAX_BODY_BYTES) return Response.json({ error: "payload_too_large" }, { status: 413 });

  const outcome = await handlePaymentWebhook({ rawBody, headers: request.headers });
  // Emails après la réponse : l'agrégateur n'attend pas l'envoi (délai max 15 s de son côté).
  if (outcome.notificationIds.length) {
    const ids = outcome.notificationIds;
    after(() => deliverNotifications(ids));
  }
  return Response.json(outcome.body, { status: outcome.status, headers: { "Cache-Control": "no-store" } });
}

export function GET(): Response {
  return Response.json({ error: "method_not_allowed" }, { status: 405, headers: { Allow: "POST" } });
}
