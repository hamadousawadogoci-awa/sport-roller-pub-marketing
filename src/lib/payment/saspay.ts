// Adaptateur SasPay — SEUL fichier qui connaît l'API SasPay. Côté serveur uniquement (node:crypto, clé secrète).
//
// Sources (consultées le 2026-11-25) :
// - documentation officielle https://docs.saspay.me (llms.txt, /api-reference/introduction, /api-reference/payments,
//   /api-reference/payments/checkout-create, /api-reference/webhooks, /sandbox) et sa spécification OpenAPI
//   https://docs.saspay.me/api-reference/openapi.json ;
// - plugin officiel « SasPay for WooCommerce » 1.0.0 (lien donné par la documentation) : enveloppe des réponses,
//   métadonnées de la session recopiées dans la transaction, relecture de la transaction au webhook.
//
// Ce qui est documenté et appliqué ici :
// - URL de base : sandbox https://sandbox-api.saspay.me/api/v1 (mode test), live https://api.saspay.me/api/v1 ;
//   c'est l'URL qui décide du mode, jamais le préfixe sk_test_/sk_live_ de la clé ;
// - authentification : en-tête « Authorization: Bearer sk_… » (serveur uniquement) ;
// - réponses enveloppées : { success, data, code } ou { success: false, error, code } ;
// - montants en chaînes décimales ("25000.00"), devise "XOF" ;
// - page hébergée : POST /checkout-sessions/ → { id, checkout_url } ; « Idempotency-Key » NON pris en charge ici ;
// - webhook : corps { event, data } ; en-têtes X-Webhook-Signature (HMAC-SHA256 hex minuscules),
//   X-Webhook-Timestamp (secondes Unix), X-Webhook-Event ; signature = HMAC(secret, "<timestamp>.<corps brut>") ;
//   refuser un horodatage à plus de 300 s ; comparaison en temps constant ;
// - statuts de transaction : PENDING, SUCCESS, FAILED, CANCELLED.
//
// TODO(SASPAY) — points à confirmer en bac à sable avant la mise en ligne (voir docs/avancement.md « à me demander ») :
// 1. GET /transactions/{id}/ renvoie bien `metadata.payment_reference` (le plugin officiel lit `metadata.order_id`
//    au même endroit ; non montré dans l'exemple OpenAPI). Sans lui, le webhook répond 404 et rien n'est confirmé.
// 2. Champ du montant dans la transaction relue : `requested_amount` (exemple OpenAPI) ou `amount` (webhook, plugin).
//    Les deux sont acceptés ; s'ils sont tous deux présents et différents, la transaction est refusée.
// 3. Codes réseau de Côte d'Ivoire (ex. "orange_ci", "mtn_ci", "moov_ci", "wave_ci") et code « carte » : la
//    normalisation du moyen de paiement ci-dessous se fait par préfixe ; un code inconnu est gardé tel quel.
// 4. Domaine des pages de paiement : pay.saspay.me (live) et sandbox-checkout.saspay.me (sandbox) d'après la doc ;
//    toute URL hors *.saspay.me est refusée (évite une redirection vers un autre site).
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { parseFcfaAmount, toDecimalString } from "./amount";
import {
  PaymentProviderError,
  type CheckoutRequest,
  type CheckoutSession,
  type PaymentMode,
  type PaymentProvider,
  type ProviderTransaction,
  type ProviderTransactionStatus,
  type SignatureCheck,
  type WebhookEvent,
  type WebhookRequest,
} from "./types";

export const SASPAY_PROVIDER_ID = "saspay";
export const SASPAY_BASE_URLS: Record<PaymentMode, string> = {
  test: "https://sandbox-api.saspay.me/api/v1",
  live: "https://api.saspay.me/api/v1",
};
/** Tolérance sur l'horodatage du webhook (documentation : 5 minutes). */
export const SASPAY_SIGNATURE_TOLERANCE_SECONDS = 300;
const REQUEST_TIMEOUT_MS = 10_000;
/** Clé de nos métadonnées dans la session (recopiée dans la transaction). */
export const SASPAY_METADATA_KEY = "payment_reference";

export type SaspayFeeMode = "DEDUCTED" | "ADD_ON";

export type SaspayConfig = {
  mode: PaymentMode;
  /** Clé API secrète (sk_test_… / sk_live_…). Jamais côté navigateur. */
  apiKey: string;
  /** Secret de signature des webhooks (affiché une seule fois dans le tableau de bord SasPay). */
  webhookSecret: string;
  /**
   * Qui paie les frais SasPay : DEDUCTED = l'entreprise (frais retirés du montant reversé, le client paie le prix exact),
   * ADD_ON = le client. Pris en compte seulement si l'option « Autoriser le choix du mode de frais par l'API »
   * est activée chez SasPay (Paramètres → Frais) ; sinon c'est le réglage du compte SasPay qui s'applique.
   */
  feeMode?: SaspayFeeMode;
  /** Pour les tests : remplace fetch. */
  fetchImpl?: typeof fetch;
};

// ─── Signature du webhook ───────────────────────────────────────────────────

/**
 * Vérifie la signature SasPay sur le corps BRUT : HMAC-SHA256(secret, "<timestamp>.<corps>") en hex,
 * horodatage à ±300 s, comparaison en temps constant. Secret absent → toujours refusé.
 */
export function verifySaspaySignature(input: {
  rawBody: Buffer;
  signature: string | null;
  timestamp: string | null;
  secret: string;
  now: Date;
}): SignatureCheck {
  if (!input.secret) return { ok: false, reason: "NO_SECRET" };
  const signature = input.signature?.trim() ?? "";
  const timestamp = input.timestamp?.trim() ?? "";
  if (!signature || !timestamp) return { ok: false, reason: "MISSING" };
  if (!/^[0-9a-fA-F]{64}$/.test(signature) || !/^\d{1,12}$/.test(timestamp)) return { ok: false, reason: "BAD_FORMAT" };
  const nowSeconds = Math.floor(input.now.getTime() / 1000);
  if (Math.abs(nowSeconds - Number(timestamp)) > SASPAY_SIGNATURE_TOLERANCE_SECONDS) return { ok: false, reason: "STALE" };
  const expected = createHmac("sha256", input.secret)
    .update(Buffer.concat([Buffer.from(`${timestamp}.`, "utf8"), input.rawBody]))
    .digest();
  const received = Buffer.from(signature.toLowerCase(), "hex");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return { ok: false, reason: "MISMATCH" };
  return { ok: true };
}

/** Signature telle que SasPay la calcule (sert aux tests et au bac à sable local). */
export function signSaspayPayload(rawBody: Buffer | string, timestamp: string, secret: string): string {
  const body = typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody;
  return createHmac("sha256", secret).update(Buffer.concat([Buffer.from(`${timestamp}.`, "utf8"), body])).digest("hex");
}

// ─── Interprétation ─────────────────────────────────────────────────────────

/** Statut SasPay → statut normalisé. */
export function mapSaspayStatus(value: unknown): ProviderTransactionStatus {
  switch (typeof value === "string" ? value.trim().toUpperCase() : "") {
    case "PENDING":
      return "PENDING";
    case "SUCCESS":
      return "SUCCEEDED";
    case "FAILED":
      return "FAILED";
    case "CANCELLED":
      return "CANCELLED";
    default:
      return "UNKNOWN";
  }
}

/** Événement webhook → statut annoncé. */
function statusFromEvent(event: string): ProviderTransactionStatus {
  switch (event) {
    case "transaction.success":
      return "SUCCEEDED";
    case "transaction.failed":
      return "FAILED";
    case "transaction.cancelled":
      return "CANCELLED";
    case "transaction.created":
      return "PENDING";
    default:
      return "UNKNOWN";
  }
}

/**
 * Code réseau SasPay (ex. "mtn_bj", "orange_ci") → moyen de paiement du site (mêmes valeurs que l'espace client).
 * TODO(SASPAY) : codes exacts de Côte d'Ivoire à confirmer (GET /networks/). Code inconnu → gardé tel quel.
 */
export function normalizeSaspayNetwork(code: unknown): string | null {
  if (typeof code !== "string") return null;
  const c = code.trim().toLowerCase();
  if (!c || c.length > 40 || !/^[a-z0-9_-]+$/.test(c)) return null;
  if (c.startsWith("orange")) return "orange_money";
  if (c.startsWith("mtn")) return "mtn_momo";
  if (c.startsWith("moov")) return "moov_money";
  if (c.startsWith("wave")) return "wave";
  if (c.startsWith("card") || c.startsWith("visa") || c.startsWith("mastercard")) return "card";
  return c;
}

/** Identifiant distant sûr (pas de « / », « .. », longueur bornée) : il est inséré dans une URL d'API. */
export function isSafeRemoteId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

/** Page de paiement acceptée : https et domaine saspay.me uniquement. */
export function isSaspayCheckoutUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && (u.hostname === "saspay.me" || u.hostname.endsWith(".saspay.me"));
  } catch {
    return false;
  }
}

/** Retire l'enveloppe { success, data, code } (le plugin officiel fait de même : `data ?? corps`). */
export function unwrapSaspayEnvelope(body: unknown): { ok: boolean; data: unknown; error: unknown } {
  if (body && typeof body === "object" && "success" in body) {
    const b = body as { success?: unknown; data?: unknown; error?: unknown };
    return { ok: b.success === true, data: b.data, error: b.error };
  }
  return { ok: true, data: body, error: undefined };
}

const webhookSchema = z.object({
  event: z.string().min(1).max(80),
  data: z
    .object({
      id: z.unknown().optional(),
      status: z.unknown().optional(),
      amount: z.unknown().optional(),
      currency: z.unknown().optional(),
      network: z.unknown().optional(),
    })
    .loose()
    .optional(),
});

/** Lit l'enveloppe { event, data } d'un webhook SasPay. null si le corps n'est pas un JSON attendu. */
export function parseSaspayWebhook(rawBody: Buffer): WebhookEvent | null {
  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return null;
  }
  const parsed = webhookSchema.safeParse(json);
  if (!parsed.success) return null;
  const { event, data } = parsed.data;
  const id = data?.id;
  return {
    type: event,
    isTransactionEvent: event.startsWith("transaction."),
    transactionId: isSafeRemoteId(id) ? id : null,
    announcedStatus: statusFromEvent(event),
    amount: parseFcfaAmount(data?.amount),
    currency: typeof data?.currency === "string" ? data.currency.trim().toUpperCase() : null,
    method: normalizeSaspayNetwork(data?.network),
  };
}

const transactionSchema = z
  .object({
    id: z.unknown(),
    status: z.unknown().optional(),
    requested_amount: z.unknown().optional(),
    amount: z.unknown().optional(),
    currency: z.unknown().optional(),
    flow_direction: z.unknown().optional(),
    metadata: z.unknown().optional(),
    network: z.unknown().optional(),
  })
  .loose();

/** Transaction SasPay (déjà sortie de l'enveloppe) → transaction normalisée. */
export function normalizeSaspayTransaction(data: unknown, expectedId: string): ProviderTransaction {
  const parsed = transactionSchema.safeParse(data);
  if (!parsed.success || parsed.data.id !== expectedId) {
    throw new PaymentProviderError("BAD_RESPONSE", "Transaction SasPay illisible ou identifiant différent");
  }
  const t = parsed.data;
  // TODO(SASPAY) point 2 : requested_amount (OpenAPI) ou amount (webhook) ; deux valeurs différentes → montant refusé.
  const requested = t.requested_amount !== undefined ? parseFcfaAmount(t.requested_amount) : null;
  const plain = t.amount !== undefined ? parseFcfaAmount(t.amount) : null;
  const amount =
    t.requested_amount !== undefined && t.amount !== undefined ? (requested === plain ? requested : null) : (requested ?? plain);
  const metadata = t.metadata && typeof t.metadata === "object" ? (t.metadata as Record<string, unknown>) : {};
  const ref = metadata[SASPAY_METADATA_KEY];
  return {
    id: expectedId,
    status: mapSaspayStatus(t.status),
    amount,
    currency: typeof t.currency === "string" ? t.currency.trim().toUpperCase() : null,
    paymentReference: typeof ref === "string" && ref.length <= 40 ? ref : null,
    direction: typeof t.flow_direction === "string" ? t.flow_direction : null,
    // Dans la transaction relue, `network` est un identifiant interne (UUID) : le moyen vient plutôt du webhook.
    method: null,
    raw: {
      id: t.id,
      status: t.status,
      requested_amount: t.requested_amount,
      amount: t.amount,
      currency: t.currency,
      flow_direction: t.flow_direction,
      metadata: t.metadata,
      fee_charge_mode: (t as Record<string, unknown>).fee_charge_mode,
      debited_amount: (t as Record<string, unknown>).debited_amount,
      net_amount: (t as Record<string, unknown>).net_amount,
      reference: (t as Record<string, unknown>).reference,
      updated_at: (t as Record<string, unknown>).updated_at,
    },
  };
}

// ─── Appels HTTP ────────────────────────────────────────────────────────────

function errorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as Record<string, unknown>;
    if (typeof e.message === "string") return `${typeof e.code === "string" ? `${e.code} : ` : ""}${e.message}`.slice(0, 300);
    return JSON.stringify(error).slice(0, 300);
  }
  return String(error ?? "").slice(0, 300);
}

/** Crée l'adaptateur SasPay à partir d'une configuration déjà validée (voir config.ts). */
export function createSaspayProvider(config: SaspayConfig): PaymentProvider {
  const baseUrl = SASPAY_BASE_URLS[config.mode];
  const doFetch = config.fetchImpl ?? fetch;

  async function call(method: "GET" | "POST", path: string, body?: unknown): Promise<unknown> {
    if (!config.apiKey) throw new PaymentProviderError("NOT_CONFIGURED", "Clé API SasPay absente");
    let res: Response;
    try {
      res = await doFetch(`${baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (e) {
      throw new PaymentProviderError("NETWORK", `SasPay injoignable : ${e instanceof Error ? e.message : e}`, null, true);
    }
    const json: unknown = await res.json().catch(() => null);
    const env = unwrapSaspayEnvelope(json);
    if (!res.ok || !env.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      // Le détail (sans la clé) reste dans les journaux serveur, jamais montré au client.
      throw new PaymentProviderError(`HTTP_${res.status}`, `SasPay ${res.status} ${errorMessage(env.error)}`.trim(), res.status, retryable);
    }
    return env.data;
  }

  return {
    id: SASPAY_PROVIDER_ID,
    mode: config.mode,

    async createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
      const data = await call("POST", "/checkout-sessions/", {
        amount: toDecimalString(request.amount),
        currency: request.currency,
        description: request.description.slice(0, 120),
        country: "CI",
        customer_email: request.customer.email,
        customer_name: request.customer.name.slice(0, 80),
        ...(request.customer.phone ? { customer_phone: request.customer.phone } : {}),
        return_url: request.returnUrl,
        expires_at: request.expiresAt.toISOString(),
        metadata: { [SASPAY_METADATA_KEY]: request.paymentReference, source: "site" },
        fee_charge_mode: config.feeMode ?? "DEDUCTED",
      });
      const d = (data ?? {}) as Record<string, unknown>;
      if (!isSafeRemoteId(d.id) || !isSaspayCheckoutUrl(d.checkout_url)) {
        throw new PaymentProviderError("BAD_RESPONSE", "Réponse SasPay sans identifiant de session ou page de paiement valide");
      }
      return { sessionId: d.id, checkoutUrl: d.checkout_url };
    },

    verifyWebhookSignature(request: WebhookRequest): SignatureCheck {
      return verifySaspaySignature({
        rawBody: request.rawBody,
        signature: request.headers.get("x-webhook-signature"),
        timestamp: request.headers.get("x-webhook-timestamp"),
        secret: config.webhookSecret,
        now: request.now,
      });
    },

    parseWebhookEvent: parseSaspayWebhook,

    async fetchTransaction(transactionId: string): Promise<ProviderTransaction> {
      if (!isSafeRemoteId(transactionId)) throw new PaymentProviderError("BAD_ID", "Identifiant de transaction invalide");
      // Même lecture que le plugin officiel (la transaction porte les métadonnées de la session).
      const data = await call("GET", `/transactions/${encodeURIComponent(transactionId)}/`);
      return normalizeSaspayTransaction(data, transactionId);
    },

    async cancelCheckout(sessionId: string): Promise<void> {
      if (!isSafeRemoteId(sessionId)) return;
      try {
        await call("POST", `/checkout-sessions/${encodeURIComponent(sessionId)}/cancel/`, {});
      } catch (e) {
        // 409 = session déjà payée/annulée/expirée : rien à faire. Le reste est journalisé, sans bloquer.
        if (!(e instanceof PaymentProviderError && e.httpStatus === 409)) {
          console.warn("[paiement] annulation de session SasPay impossible :", e instanceof Error ? e.message : e);
        }
      }
    },
  };
}
