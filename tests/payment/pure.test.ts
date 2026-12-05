// Tests purs du paiement (étape 8) : signature du webhook SasPay, montants, lien de paiement sans compte,
// configuration (mode test par défaut, refus si incomplète), validation, adaptateur SasPay avec un faux réseau.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isPayableAmount, parseFcfaAmount, toDecimalString } from "@/lib/payment/amount";
import { getPaymentProvider, paymentLinkSecret, paymentSessionMinutes, paymentSettingsFromEnv } from "@/lib/payment/config";
import { createPayToken, verifyPayToken } from "@/lib/payment/pay-token";
import { generatePaymentReference, isPaymentReference } from "@/lib/payment/reference";
import {
  createSaspayProvider,
  isSaspayCheckoutUrl,
  mapSaspayStatus,
  normalizeSaspayNetwork,
  normalizeSaspayTransaction,
  parseSaspayWebhook,
  signSaspayPayload,
  unwrapSaspayEnvelope,
  verifySaspaySignature,
} from "@/lib/payment/saspay";
import { payRequestSchema } from "@/lib/payment/validation";

const SECRET = "whsec_test_0123456789abcdef";
const NOW = new Date("2026-11-25T12:00:00Z");
const TS = String(Math.floor(NOW.getTime() / 1000));

describe("signature du webhook SasPay", () => {
  const body = Buffer.from(JSON.stringify({ event: "transaction.success", data: { id: "abc", amount: "25000.00", currency: "XOF", note: "élève" } }), "utf8");
  const good = signSaspayPayload(body, TS, SECRET);
  const check = (over: Partial<Parameters<typeof verifySaspaySignature>[0]>) =>
    verifySaspaySignature({ rawBody: body, signature: good, timestamp: TS, secret: SECRET, now: NOW, ...over });

  test("signature correcte acceptée (corps brut, accents compris), majuscules tolérées", () => {
    assert.deepEqual(check({}), { ok: true });
    assert.deepEqual(check({ signature: good.toUpperCase() }), { ok: true });
  });
  test("signature invalide refusée : autre secret, corps modifié, horodatage modifié", () => {
    assert.deepEqual(check({ secret: "autre-secret" }), { ok: false, reason: "MISMATCH" });
    assert.deepEqual(check({ rawBody: Buffer.from(body.toString("utf8").replace("25000", "25001")) }), { ok: false, reason: "MISMATCH" });
    assert.deepEqual(check({ timestamp: String(Number(TS) - 1) }), { ok: false, reason: "MISMATCH" });
  });
  test("horodatage hors tolérance (± 300 s) refusé, même bien signé", () => {
    const old = String(Number(TS) - 301);
    assert.deepEqual(check({ timestamp: old, signature: signSaspayPayload(body, old, SECRET) }), { ok: false, reason: "STALE" });
    const ok = String(Number(TS) - 299);
    assert.deepEqual(check({ timestamp: ok, signature: signSaspayPayload(body, ok, SECRET) }), { ok: true });
  });
  test("secret absent → toujours refusé (jamais accepté par défaut) ; en-têtes absents ou mal formés refusés", () => {
    assert.deepEqual(check({ secret: "" }), { ok: false, reason: "NO_SECRET" });
    assert.deepEqual(check({ signature: null }), { ok: false, reason: "MISSING" });
    assert.deepEqual(check({ timestamp: null }), { ok: false, reason: "MISSING" });
    assert.deepEqual(check({ signature: "zz" }), { ok: false, reason: "BAD_FORMAT" });
    assert.deepEqual(check({ timestamp: "12a" }), { ok: false, reason: "BAD_FORMAT" });
  });
  test("l'adaptateur lit les en-têtes X-Webhook-*", () => {
    const provider = createSaspayProvider({ mode: "test", apiKey: "sk_test_x", webhookSecret: SECRET });
    const headers = new Headers({ "X-Webhook-Signature": good, "X-Webhook-Timestamp": TS });
    assert.deepEqual(provider.verifyWebhookSignature({ rawBody: body, headers, now: NOW }), { ok: true });
    const noSecret = createSaspayProvider({ mode: "test", apiKey: "sk_test_x", webhookSecret: "" });
    assert.equal(noSecret.verifyWebhookSignature({ rawBody: body, headers, now: NOW }).ok, false);
  });
});

describe("montants FCFA", () => {
  test("conversion stricte : entiers seulement, jamais d'arrondi", () => {
    assert.equal(toDecimalString(25_000), "25000.00");
    assert.throws(() => toDecimalString(2.5));
    assert.throws(() => toDecimalString(0));
    assert.equal(parseFcfaAmount("25000.00"), 25_000);
    assert.equal(parseFcfaAmount("25000"), 25_000);
    assert.equal(parseFcfaAmount(25_000), 25_000);
    for (const bad of ["25000.50", "-1", "2.5e4", "", " ", "abc", "0", 0, 2.5, NaN, null, undefined, "1".repeat(14)]) {
      assert.equal(parseFcfaAmount(bad), null, String(bad));
    }
    assert.ok(isPayableAmount(1));
    assert.ok(!isPayableAmount(0));
    assert.ok(!isPayableAmount(100_000_000));
  });
});

describe("lien de paiement sans compte", () => {
  const secret = "s".repeat(40);
  test("valide uniquement pour le bon objet, le bon secret, avant expiration", () => {
    const t = createPayToken("order", "CMD-2026-0001", secret, NOW);
    assert.ok(verifyPayToken(t, "order", "CMD-2026-0001", secret, NOW));
    assert.ok(!verifyPayToken(t, "order", "CMD-2026-0002", secret, NOW));
    assert.ok(!verifyPayToken(t, "booking", "CMD-2026-0001", secret, NOW));
    assert.ok(!verifyPayToken(t, "order", "CMD-2026-0001", "x".repeat(40), NOW));
    assert.ok(!verifyPayToken(t, "order", "CMD-2026-0001", null, NOW));
    assert.ok(!verifyPayToken(t, "order", "CMD-2026-0001", secret, new Date(NOW.getTime() + 8 * 86_400_000)));
    const forged = t.replace("CMD-2026-0001", "CMD-2026-0002");
    assert.ok(!verifyPayToken(forged, "order", "CMD-2026-0002", secret, NOW));
    assert.ok(!verifyPayToken(`${t}x`, "order", "CMD-2026-0001", secret, NOW));
    assert.throws(() => createPayToken("order", "n'importe quoi", secret));
  });
});

describe("références et validation", () => {
  test("référence de paiement aléatoire au bon format", () => {
    const refs = new Set(Array.from({ length: 200 }, generatePaymentReference));
    assert.equal(refs.size, 200);
    for (const r of refs) assert.ok(isPaymentReference(r), r);
    assert.ok(!isPaymentReference("PAY-123"));
    assert.ok(!isPaymentReference("pay-0123456789ABCDEF"));
  });
  test("le navigateur ne peut pas imposer un montant ; référence du bon type exigée", () => {
    const ok = payRequestSchema.safeParse({ kind: "order", reference: "cmd-2026-0001", amount: 1, totalAmount: 1 });
    assert.ok(ok.success);
    assert.deepEqual(Object.keys(ok.data).sort(), ["kind", "reference"]);
    assert.equal(ok.data.reference, "CMD-2026-0001");
    assert.ok(!payRequestSchema.safeParse({ kind: "order", reference: "RS-2026-0001" }).success);
    assert.ok(!payRequestSchema.safeParse({ kind: "quote", reference: "DV-2026-0001", token: "court" }).success);
    assert.ok(!payRequestSchema.safeParse({ kind: "autre", reference: "CMD-2026-0001" }).success);
  });
});

describe("configuration", () => {
  const full = { PAYMENT_PROVIDER: "saspay", PAYMENT_API_KEY: "sk_test_abc", PAYMENT_WEBHOOK_SECRET: "whsec" };
  test("désactivé tant qu'une valeur manque ; mode test par défaut ; réel seulement si demandé", () => {
    assert.equal(paymentSettingsFromEnv({}).enabled, false);
    assert.equal(paymentSettingsFromEnv({ ...full, PAYMENT_API_KEY: "" }).enabled, false);
    assert.equal(paymentSettingsFromEnv({ ...full, PAYMENT_WEBHOOK_SECRET: " " }).enabled, false);
    assert.equal(paymentSettingsFromEnv({ ...full, PAYMENT_PROVIDER: "autre" }).enabled, false);
    const s = paymentSettingsFromEnv(full);
    assert.ok(s.enabled && s.mode === "test");
    assert.equal(paymentSettingsFromEnv({ ...full, PAYMENT_MODE: "production" }).enabled, false);
    assert.equal(paymentSettingsFromEnv({ ...full, PAYMENT_API_KEY: "sk_live_abc" }).enabled, false);
    assert.equal(paymentSettingsFromEnv({ ...full, PAYMENT_MODE: "live" }).enabled, false);
    const live = paymentSettingsFromEnv({ ...full, PAYMENT_MODE: "live", PAYMENT_API_KEY: "sk_live_abc" });
    assert.ok(live.enabled && live.mode === "live");
    assert.equal(getPaymentProvider({}), null);
    assert.equal(getPaymentProvider(full)?.mode, "test");
  });
  test("sur Vercel, le mode réel n'est accepté qu'en Production", () => {
    const live = { ...full, PAYMENT_MODE: "live", PAYMENT_API_KEY: "sk_live_abc" };
    assert.equal(paymentSettingsFromEnv({ ...live, VERCEL_ENV: "preview" }).enabled, false);
    assert.equal(paymentSettingsFromEnv({ ...live, VERCEL_ENV: "development" }).enabled, false);
    assert.equal(getPaymentProvider({ ...live, VERCEL_ENV: "preview" }), null);
    assert.ok(paymentSettingsFromEnv({ ...live, VERCEL_ENV: "production" }).enabled);
    assert.ok(paymentSettingsFromEnv({ ...full, VERCEL_ENV: "preview" }).enabled);
  });
  test("durée de la page de paiement bornée ; secret des liens d'au moins 32 caractères", () => {
    assert.equal(paymentSessionMinutes({}), 30);
    assert.equal(paymentSessionMinutes({ PAYMENT_SESSION_MINUTES: "1" }), 10);
    assert.equal(paymentSessionMinutes({ PAYMENT_SESSION_MINUTES: "99999" }), 1440);
    assert.equal(paymentSessionMinutes({ PAYMENT_SESSION_MINUTES: "abc" }), 30);
    assert.equal(paymentLinkSecret({ PAYMENT_LINK_SECRET: "court" }), null);
    assert.equal(paymentLinkSecret({ PAYMENT_LINK_SECRET: "x".repeat(32) }), "x".repeat(32));
  });
});

describe("adaptateur SasPay", () => {
  test("interprétation des statuts, réseaux, enveloppe et pages de paiement", () => {
    assert.equal(mapSaspayStatus("SUCCESS"), "SUCCEEDED");
    assert.equal(mapSaspayStatus("failed"), "FAILED");
    assert.equal(mapSaspayStatus("CANCELLED"), "CANCELLED");
    assert.equal(mapSaspayStatus("PENDING"), "PENDING");
    assert.equal(mapSaspayStatus("PAID"), "UNKNOWN");
    assert.equal(normalizeSaspayNetwork("orange_ci"), "orange_money");
    assert.equal(normalizeSaspayNetwork("mtn_bj"), "mtn_momo");
    assert.equal(normalizeSaspayNetwork("wave_ci"), "wave");
    assert.equal(normalizeSaspayNetwork("../x"), null);
    assert.deepEqual(unwrapSaspayEnvelope({ success: true, data: { id: "1" }, code: 200 }), { ok: true, data: { id: "1" }, error: undefined });
    assert.equal(unwrapSaspayEnvelope({ success: false, error: { code: "x" } }).ok, false);
    assert.ok(isSaspayCheckoutUrl("https://pay.saspay.me/checkout/abc"));
    assert.ok(isSaspayCheckoutUrl("https://sandbox-checkout.saspay.me/checkout/abc"));
    assert.ok(!isSaspayCheckoutUrl("http://pay.saspay.me/checkout/abc"));
    assert.ok(!isSaspayCheckoutUrl("https://saspay.me.evil.com/x"));
  });
  test("webhook lu : événement, transaction, montant ; JSON invalide → null", () => {
    const e = parseSaspayWebhook(Buffer.from(JSON.stringify({ event: "transaction.success", data: { id: "tx_1", amount: "25000.00", currency: "xof", network: "mtn_ci" } })));
    assert.deepEqual(e, { type: "transaction.success", isTransactionEvent: true, transactionId: "tx_1", announcedStatus: "SUCCEEDED", amount: 25_000, currency: "XOF", method: "mtn_momo" });
    assert.equal(parseSaspayWebhook(Buffer.from("pas du json")), null);
    assert.equal(parseSaspayWebhook(Buffer.from(JSON.stringify({ data: {} }))), null);
    assert.equal(parseSaspayWebhook(Buffer.from(JSON.stringify({ event: "transaction.failed", data: { id: "../../x" } })))?.transactionId, null);
  });
  test("transaction relue : montant douteux ou contradictoire → null ; identifiant différent → erreur", () => {
    const base = { id: "tx_1", status: "SUCCESS", currency: "XOF", metadata: { payment_reference: "PAY-0123456789ABCDEF" } };
    assert.equal(normalizeSaspayTransaction({ ...base, requested_amount: "25000.00" }, "tx_1").amount, 25_000);
    assert.equal(normalizeSaspayTransaction({ ...base, amount: "25000.00" }, "tx_1").amount, 25_000);
    assert.equal(normalizeSaspayTransaction({ ...base, requested_amount: "25000.00", amount: "24000.00" }, "tx_1").amount, null);
    assert.equal(normalizeSaspayTransaction({ ...base, requested_amount: "25000.50" }, "tx_1").amount, null);
    assert.equal(normalizeSaspayTransaction({ ...base, requested_amount: "1" }, "tx_1").paymentReference, "PAY-0123456789ABCDEF");
    assert.throws(() => normalizeSaspayTransaction({ ...base, id: "tx_2" }, "tx_1"));
  });
  test("création de page : URL du bac à sable, montant décimal, métadonnées ; réponse non SasPay refusée", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    let checkoutUrl = "https://sandbox-checkout.saspay.me/checkout/abc";
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ success: true, data: { id: "sess_1", checkout_url: checkoutUrl }, code: 201 }), { status: 201 });
    }) as unknown as typeof fetch;
    const p = createSaspayProvider({ mode: "test", apiKey: "sk_test_abc", webhookSecret: SECRET, fetchImpl });
    const req = {
      paymentReference: "PAY-0123456789ABCDEF",
      amount: 25_000,
      currency: "XOF" as const,
      description: "Commande CMD-2026-0001",
      customer: { name: "Awa", email: "awa@example.com", phone: "+2250700000000" },
      returnUrl: "https://exemple.ci/paiement/confirmation?ref=PAY-0123456789ABCDEF",
      expiresAt: NOW,
    };
    assert.deepEqual(await p.createCheckout(req), { sessionId: "sess_1", checkoutUrl });
    assert.equal(calls[0]!.url, "https://sandbox-api.saspay.me/api/v1/checkout-sessions/");
    assert.equal((calls[0]!.init.headers as Record<string, string>).Authorization, "Bearer sk_test_abc");
    const sent = JSON.parse(String(calls[0]!.init.body));
    assert.equal(sent.amount, "25000.00");
    assert.equal(sent.currency, "XOF");
    assert.deepEqual(sent.metadata, { payment_reference: "PAY-0123456789ABCDEF", source: "site" });
    checkoutUrl = "https://autre-site.com/pay";
    await assert.rejects(p.createCheckout(req));
  });
});
