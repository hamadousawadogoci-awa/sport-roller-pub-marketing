// Tests RÉELS en base du paiement en ligne (étape 8, règles n° 2 à 6) : webhook rejoué, signature, montant,
// stock jamais négatif, place rendue après échec, propriété. L'API SasPay est simulée par un faux `fetch`
// branché sur le VRAI adaptateur (signature HMAC, enveloppe, métadonnées) : aucun appel réseau, aucun argent réel.
// Lancement : npm test (base de .env.local). Toutes les données créées sont effacées à la fin.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

type Payments = typeof import("@/server/payments");
type Orders = typeof import("@/server/orders");
type Bookings = typeof import("@/server/bookings");
type Instant = typeof import("@/server/instant-quotes");
type Db = (typeof import("@/lib/db"))["db"];
type Provider = import("@/lib/payment/types").PaymentProvider;

const enabled = Boolean(process.env.DATABASE_URL);
const TAG = `t${randomUUID().slice(0, 8)}`;
const WEBHOOK_SECRET = `whsec_${TAG}_secret`;
const LINK_SECRET = `link_${TAG}_${"x".repeat(32)}`;
const SITE = "https://exemple-test.ci";
const phoneBase = randomInt(10_000_000, 80_000_000);
let seq = 0;

let db: Db;
let P: Payments;
let O: Orders;
let B: Bookings;
let I: Instant;
let provider: Provider;
let sign: (body: string, ts: string, secret: string) => string;
let payToken: (kind: "order" | "booking", ref: string) => string;
let hashGuest: (t: string) => string;
let collectifId: string;
let year: number;
const counters: Record<string, number | null> = {};
let ready = false;
const productIds: string[] = [];
const sessionIds: string[] = [];
const quoteIds: string[] = [];
const authUserIds: string[] = [];

/** « Serveur SasPay » simulé : sessions créées et transactions que le test fait évoluer. */
const sessions = new Map<string, { amount: string; currency: string; metadata: Record<string, string>; fee?: string }>();
const transactions = new Map<string, Record<string, unknown>>();
let failNextCheckout = false;

async function fakeFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const path = new URL(url).pathname.replace("/api/v1", "");
  const json = (status: number, data: unknown) => new Response(JSON.stringify({ success: status < 400, data, code: status }), { status });
  if (init.method === "POST" && path === "/checkout-sessions/") {
    if (failNextCheckout) {
      failNextCheckout = false;
      return new Response(JSON.stringify({ success: false, error: { message: "panne", code: "x" }, code: 503 }), { status: 503 });
    }
    const body = JSON.parse(String(init.body));
    const id = randomUUID();
    sessions.set(id, { amount: body.amount, currency: body.currency, metadata: body.metadata, fee: body.fee_charge_mode });
    return json(201, { id, checkout_url: `https://sandbox-checkout.saspay.me/checkout/${id}`, status: "PENDING" });
  }
  if (init.method === "POST" && /^\/checkout-sessions\/[^/]+\/cancel\/$/.test(path)) return json(200, { status: "CANCELLED" });
  const m = /^\/transactions\/([^/]+)\/$/.exec(path);
  if (m) {
    const t = transactions.get(m[1]!);
    return t ? json(200, t) : json(404, { message: "Transaction introuvable.", code: "not_found" });
  }
  return json(404, { message: "route inconnue" });
}

/** Ce que SasPay enregistrerait si le client payait la session `paymentRef` (statut et montant au choix du test). */
function saspayTransaction(paymentRef: string, opts: { status: string; amount?: string; currency?: string }): string {
  const session = [...sessions.values()].find((s) => s.metadata.payment_reference === paymentRef);
  assert.ok(session, `session SasPay introuvable pour ${paymentRef}`);
  const id = randomUUID();
  transactions.set(id, {
    id,
    reference: `TXN-${id.slice(0, 8)}`,
    status: opts.status,
    requested_amount: opts.amount ?? session.amount,
    currency: opts.currency ?? session.currency,
    flow_direction: "INBOUND",
    metadata: session.metadata,
  });
  return id;
}

/** Envoie un webhook signé au traitement du site (comme SasPay le ferait). */
async function webhook(event: string, txId: string, opts: { secret?: string; tsOffset?: number; tamper?: boolean; amount?: string } = {}) {
  const t = transactions.get(txId)!;
  let body = JSON.stringify({ event, data: { id: txId, status: t.status, amount: opts.amount ?? t.requested_amount, currency: t.currency, network: "orange_ci" } });
  const now = new Date();
  const ts = String(Math.floor(now.getTime() / 1000) + (opts.tsOffset ?? 0));
  const signature = sign(body, ts, opts.secret ?? WEBHOOK_SECRET);
  if (opts.tamper) body = body.replace('"currency"', '"currency_"');
  const headers = new Headers({ "Content-Type": "application/json", "X-Webhook-Signature": signature, "X-Webhook-Timestamp": ts, "X-Webhook-Event": event });
  return P.handlePaymentWebhook({ rawBody: Buffer.from(body, "utf8"), headers, now, provider });
}

const pay = (input: Record<string, unknown>, profileId: string | null = null, extra: Partial<Parameters<Payments["startPayment"]>[1]> = {}) =>
  P.startPayment(input, { profileId, siteUrl: SITE, provider, linkSecret: LINK_SECRET, ...extra });

const nextPhone = () => `05${String(phoneBase + seq++).padStart(8, "0")}`;

async function createProduct(name: string, price: number, stock: number) {
  const slug = `${TAG}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const p = await db.product.create({
    data: {
      slug,
      name: `${name} ${TAG}`,
      description: "Produit de test",
      category: `Catégorie ${TAG}`,
      images: [],
      variants: { create: [{ sku: `${slug}-0`, price, stock }] },
    },
    select: { id: true, variants: { select: { id: true } } },
  });
  productIds.push(p.id);
  return p.variants[0]!.id;
}

async function shopOrder(variantId: string, quantity: number, profileId: string | null = null) {
  const n = seq;
  const r = await O.submitOrderRequest(
    {
      items: [{ variantId, quantity }],
      contactName: "Client Test",
      contactPhone: nextPhone(),
      contactEmail: `${TAG}-${n}@example.com`,
      fulfillmentMode: "PICKUP",
      consentContact: true,
      website: "",
      startedAt: Date.now() - 10_000,
    },
    { ip: null, profileId, deliveryFee: null },
  );
  assert.ok(r.ok, JSON.stringify(r));
  return r.reference;
}

async function createSession(capacity: number) {
  const startsAt = new Date(Date.now() + 7 * 86_400_000);
  const zone = await db.zone.findUniqueOrThrow({ where: { slug: "cocody" }, select: { id: true } });
  const s = await db.courseSession.create({
    data: { courseTypeId: collectifId, zoneId: zone.id, location: `Campus TEST ${TAG}`, startsAt, endsAt: new Date(startsAt.getTime() + 7_200_000), capacity },
    select: { id: true },
  });
  sessionIds.push(s.id);
  return s.id;
}

async function groupBooking(sessionId: string, profileId: string | null = null) {
  const n = seq;
  const r = await B.submitBookingRequest(
    {
      kind: "collectif",
      sessionId,
      participantName: "Élève Test",
      participantAge: 10,
      contactName: "Parent Test",
      contactPhone: nextPhone(),
      contactEmail: `${TAG}-${n}@example.com`,
      consentContact: true,
      website: "",
      startedAt: Date.now() - 10_000,
    },
    { ip: null, profileId },
  );
  assert.ok(r.ok, JSON.stringify(r));
  return r.reference;
}

async function createAuthUser(email: string): Promise<string | null> {
  const id = randomUUID();
  try {
    await db.$executeRaw`INSERT INTO auth.users ("id", "email", "email_confirmed_at") VALUES (${id}::uuid, ${email}, ${new Date()})`;
    authUserIds.push(id);
    await db.profile.upsert({ where: { id }, update: {}, create: { id, email } });
    return id;
  } catch (e) {
    console.warn("[test] compte de test impossible à créer :", e instanceof Error ? e.message : e);
    return null;
  }
}

const stockOf = async (variantId: string) => (await db.productVariant.findUniqueOrThrow({ where: { id: variantId }, select: { stock: true } })).stock;
const seats = async (id: string) => (await db.courseSession.findUniqueOrThrow({ where: { id }, select: { bookedCount: true } })).bookedCount;
const paymentByRef = (reference: string) => db.payment.findUniqueOrThrow({ where: { reference } });
const reviewOf = (raw: unknown) => (raw as { review?: { reason: string } } | null)?.review?.reason ?? null;

describe("paiement en ligne en base", { skip: !enabled && "DATABASE_URL absent" }, () => {
  before(async () => {
    ({ db } = await import("@/lib/db"));
    P = await import("@/server/payments");
    O = await import("@/server/orders");
    B = await import("@/server/bookings");
    I = await import("@/server/instant-quotes");
    const saspay = await import("@/lib/payment/saspay");
    sign = saspay.signSaspayPayload;
    const tok = await import("@/lib/payment/pay-token");
    payToken = (kind, ref) => tok.createPayToken(kind, ref, LINK_SECRET);
    hashGuest = (await import("@/lib/quotes/guest-token")).hashGuestToken;
    provider = saspay.createSaspayProvider({ mode: "test", apiKey: "sk_test_fake", webhookSecret: WEBHOOK_SECRET, fetchImpl: fakeFetch as unknown as typeof fetch });
    collectifId = (await db.courseType.findUniqueOrThrow({ where: { slug: "collectif" }, select: { id: true } })).id;
    year = (await import("@/lib/dates")).abidjanYear();
    for (const prefix of ["CMD", "RS", "DV"]) {
      counters[prefix] = (await db.referenceCounter.findUnique({ where: { prefix_year: { prefix, year } } }))?.value ?? null;
    }
    ready = true;
  });

  after(async () => {
    if (!db) return;
    if (!ready) return db.$disconnect();
    const orders = await db.order.findMany({
      where: {
        OR: [
          { contactEmail: { startsWith: `${TAG}-` } },
          { quoteId: { in: quoteIds } },
          { bookings: { some: { sessionId: { in: sessionIds } } } },
        ],
      },
      select: { id: true },
    });
    const orderIds = orders.map((o) => o.id);
    const payments = await db.payment.findMany({ where: { orderId: { in: orderIds } }, select: { id: true } });
    const bookings = await db.booking.findMany({ where: { sessionId: { in: sessionIds } }, select: { id: true } });
    const metaIds = [...orderIds, ...payments.map((p) => p.id), ...bookings.map((b) => b.id), ...quoteIds];
    if (metaIds.length) await db.$executeRaw`DELETE FROM "notifications" WHERE "meta"->>'id' = ANY(${metaIds})`;
    await db.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await db.booking.deleteMany({ where: { sessionId: { in: sessionIds } } });
    await db.order.deleteMany({ where: { id: { in: orderIds } } });
    await db.courseSession.deleteMany({ where: { id: { in: sessionIds } } });
    await db.quote.deleteMany({ where: { id: { in: quoteIds } } });
    await db.product.deleteMany({ where: { id: { in: productIds } } });
    if (authUserIds.length) {
      await db.profile.deleteMany({ where: { id: { in: authUserIds } } });
      await db.$executeRaw`DELETE FROM auth.users WHERE "id" = ANY(${authUserIds}::uuid[])`;
    }
    for (const [prefix, value] of Object.entries(counters)) {
      if (value === null) await db.referenceCounter.deleteMany({ where: { prefix, year } });
      else await db.referenceCounter.update({ where: { prefix_year: { prefix, year } }, data: { value } });
    }
    const left = (await db.order.count({ where: { contactEmail: { startsWith: `${TAG}-` } } })) + (await db.product.count({ where: { slug: { startsWith: `${TAG}-` } } }));
    assert.equal(left, 0, "données de test restantes");
    await db.$disconnect();
  });

  test("commande : montant recalculé en base, page réutilisée, paiement confirmé UNE fois (webhook rejoué), stock retiré une fois", async () => {
    const v = await createProduct("Roller Payant", 10_000, 3);
    const ref = await shopOrder(v, 2);
    const token = payToken("order", ref);

    const first = await pay({ kind: "order", reference: ref, token, amount: 1, totalAmount: 1 });
    assert.ok(first.ok, JSON.stringify(first));
    assert.equal(first.amount, 20_000);
    const session = [...sessions.values()].find((s) => s.metadata.payment_reference === first.paymentReference)!;
    assert.equal(session.amount, "20000.00");
    assert.equal(session.currency, "XOF");
    // Double clic : même page de paiement, aucun nouveau paiement.
    const again = await pay({ kind: "order", reference: ref, token });
    assert.ok(again.ok && again.paymentReference === first.paymentReference && again.checkoutUrl === first.checkoutUrl);
    const order = await db.order.findUniqueOrThrow({ where: { reference: ref }, select: { id: true } });
    assert.equal(await db.payment.count({ where: { orderId: order.id } }), 1);
    assert.equal((await paymentByRef(first.paymentReference)).status, "PENDING");
    assert.equal(await stockOf(v), 3, "stock intact tant que le paiement n'est pas confirmé");

    // La page de retour ne confirme rien : elle lit la base.
    assert.equal((await P.getPaymentReturnView(first.paymentReference))?.status, "PENDING");

    const tx = saspayTransaction(first.paymentReference, { status: "SUCCESS" });
    const r1 = await webhook("transaction.success", tx);
    assert.equal(r1.status, 200);
    assert.ok(r1.notificationIds.length >= 2, "confirmation client + notification entreprise");
    const p1 = await paymentByRef(first.paymentReference);
    assert.equal(p1.status, "SUCCEEDED");
    assert.equal(p1.providerTransactionId, tx);
    assert.equal(p1.method, "orange_money");
    assert.ok(p1.confirmedAt);
    assert.equal((await db.order.findUniqueOrThrow({ where: { reference: ref } })).status, "PAID");
    assert.equal(await stockOf(v), 1);

    // Webhook rejoué (même événement, deux fois) : aucun effet de plus.
    const notifBefore = await db.notification.count({ where: { meta: { path: ["id"], equals: order.id } } });
    for (let i = 0; i < 2; i++) {
      const r = await webhook("transaction.success", tx);
      assert.equal(r.status, 200);
      assert.deepEqual(r.notificationIds, []);
    }
    const p2 = await paymentByRef(first.paymentReference);
    assert.equal(p2.status, "SUCCEEDED");
    assert.equal(p2.confirmedAt?.getTime(), p1.confirmedAt?.getTime());
    assert.equal(await stockOf(v), 1, "stock retiré une seule fois");
    assert.equal(await db.notification.count({ where: { meta: { path: ["id"], equals: order.id } } }), notifBefore);
    assert.equal(((p2.rawWebhook as { events: unknown[] }).events).length, 3, "chaque webhook brut est conservé");
    // Un échec tardif ne défait rien.
    transactions.get(tx)!.status = "FAILED";
    assert.equal((await webhook("transaction.failed", tx)).status, 200);
    assert.equal((await paymentByRef(first.paymentReference)).status, "SUCCEEDED");

    const view = await P.getPaymentReturnView(first.paymentReference);
    assert.equal(view?.status, "SUCCEEDED");
    assert.equal(view?.objectReference, ref);
    const paidAgain = await pay({ kind: "order", reference: ref, token });
    assert.ok(!paidAgain.ok && paidAgain.code === "ALREADY_PAID");
  });

  test("signature invalide, trop ancienne ou paiement non configuré : refus, rien ne change", async () => {
    const v = await createProduct("Casque Signe", 8_000, 5);
    const ref = await shopOrder(v, 1);
    const started = await pay({ kind: "order", reference: ref, token: payToken("order", ref) });
    assert.ok(started.ok);
    const tx = saspayTransaction(started.paymentReference, { status: "SUCCESS" });

    assert.equal((await webhook("transaction.success", tx, { secret: "mauvais-secret" })).status, 401);
    assert.equal((await webhook("transaction.success", tx, { tamper: true })).status, 401);
    assert.equal((await webhook("transaction.success", tx, { tsOffset: -400 })).status, 401);
    const headers = new Headers({ "Content-Type": "application/json" });
    const unsigned = await P.handlePaymentWebhook({ rawBody: Buffer.from(JSON.stringify({ event: "transaction.success", data: { id: tx } })), headers, provider });
    assert.equal(unsigned.status, 401);
    const disabled = await P.handlePaymentWebhook({ rawBody: Buffer.from("{}"), headers, provider: null });
    assert.equal(disabled.status, 503);

    const p = await paymentByRef(started.paymentReference);
    assert.equal(p.status, "PENDING");
    assert.equal(p.confirmedAt, null);
    assert.equal(await stockOf(v), 5);
    assert.equal((await db.order.findUniqueOrThrow({ where: { reference: ref } })).status, "PENDING_PAYMENT");
    // Paiement en ligne non configuré : le bouton « payer » est refusé proprement.
    const off = await pay({ kind: "order", reference: ref, token: payToken("order", ref) }, null, { provider: null });
    assert.ok(!off.ok && off.code === "DISABLED");
  });

  test("montant ou devise incohérents : paiement refusé, commande non validée, alerte à l'entreprise", async () => {
    const v = await createProduct("Roues Montant", 12_000, 4);
    const ref = await shopOrder(v, 1);
    const started = await pay({ kind: "order", reference: ref, token: payToken("order", ref) });
    assert.ok(started.ok);
    const tx = saspayTransaction(started.paymentReference, { status: "SUCCESS", amount: "100.00" });
    const r = await webhook("transaction.success", tx);
    assert.equal(r.status, 200);
    assert.equal(r.notificationIds.length, 1, "alerte entreprise");
    const p = await paymentByRef(started.paymentReference);
    assert.equal(p.status, "FAILED");
    assert.equal(reviewOf(p.rawWebhook), "AMOUNT_MISMATCH");
    assert.equal((await db.order.findUniqueOrThrow({ where: { reference: ref } })).status, "PENDING_PAYMENT");
    assert.equal(await stockOf(v), 4);

    // Devise différente (même montant) : même refus.
    const ref2 = await shopOrder(v, 1);
    const s2 = await pay({ kind: "order", reference: ref2, token: payToken("order", ref2) });
    assert.ok(s2.ok);
    const tx2 = saspayTransaction(s2.paymentReference, { status: "SUCCESS", currency: "XAF" });
    await webhook("transaction.success", tx2);
    assert.equal((await paymentByRef(s2.paymentReference)).status, "FAILED");
    // Montant annoncé par le webhook différent de celui relu chez SasPay : refus aussi.
    const ref3 = await shopOrder(v, 1);
    const s3 = await pay({ kind: "order", reference: ref3, token: payToken("order", ref3) });
    assert.ok(s3.ok);
    const tx3 = saspayTransaction(s3.paymentReference, { status: "SUCCESS" });
    await webhook("transaction.success", tx3, { amount: "1.00" });
    assert.equal((await paymentByRef(s3.paymentReference)).status, "FAILED");
    assert.equal(await stockOf(v), 4);
  });

  test("stock jamais négatif : deux paiements pour le dernier article → un seul validé, l'autre signalé", async () => {
    const v = await createProduct("Dernier Roller", 30_000, 1);
    const refA = await shopOrder(v, 1);
    const refB = await shopOrder(v, 1);
    const a = await pay({ kind: "order", reference: refA, token: payToken("order", refA) });
    const b = await pay({ kind: "order", reference: refB, token: payToken("order", refB) });
    assert.ok(a.ok && b.ok);
    const txA = saspayTransaction(a.paymentReference, { status: "SUCCESS" });
    const txB = saspayTransaction(b.paymentReference, { status: "SUCCESS" });
    const [ra, rb] = await Promise.all([webhook("transaction.success", txA), webhook("transaction.success", txB)]);
    assert.equal(ra.status, 200);
    assert.equal(rb.status, 200);
    assert.equal(await stockOf(v), 0);
    const statuses = [
      (await db.order.findUniqueOrThrow({ where: { reference: refA } })).status,
      (await db.order.findUniqueOrThrow({ where: { reference: refB } })).status,
    ].sort();
    assert.deepEqual(statuses, ["PAID", "PENDING_PAYMENT"]);
    const reviews = [reviewOf((await paymentByRef(a.paymentReference)).rawWebhook), reviewOf((await paymentByRef(b.paymentReference)).rawWebhook)];
    assert.deepEqual(reviews.filter(Boolean), ["INSUFFICIENT_STOCK"]);
    // Plus de stock : un nouveau paiement est refusé avant même d'ouvrir la page de paiement.
    const refC = await shopOrder(await createProduct("Autre", 1_000, 1), 1);
    await db.productVariant.updateMany({ where: { product: { slug: `${TAG}-autre` } }, data: { stock: 0 } });
    const c = await pay({ kind: "order", reference: refC, token: payToken("order", refC) });
    assert.ok(!c.ok && c.code === "OUT_OF_STOCK");
  });

  test("cours en groupe : place bloquée pendant le paiement, rendue après échec, confirmée après succès", async () => {
    const sessionId = await createSession(1);
    const ref = await groupBooking(sessionId);
    assert.equal(await seats(sessionId), 1);
    const started = await pay({ kind: "booking", reference: ref, token: payToken("booking", ref) });
    assert.ok(started.ok, JSON.stringify(started));
    assert.equal(started.amount, 25_000, "prix de la formule lu en base");
    const booking = await db.booking.findUniqueOrThrow({ where: { reference: ref } });
    assert.equal(booking.status, "PENDING_PAYMENT");
    assert.ok(booking.holdExpiresAt && booking.holdExpiresAt > new Date());
    assert.ok(booking.orderId);

    const failed = saspayTransaction(started.paymentReference, { status: "FAILED" });
    const r = await webhook("transaction.failed", failed);
    assert.equal(r.status, 200);
    assert.equal((await paymentByRef(started.paymentReference)).status, "FAILED");
    assert.equal((await db.booking.findUniqueOrThrow({ where: { reference: ref } })).status, "EXPIRED");
    assert.equal(await seats(sessionId), 0, "place rendue après l'échec");
    // Rejoué : la place n'est pas rendue deux fois.
    await webhook("transaction.failed", failed);
    assert.equal(await seats(sessionId), 0);

    // Le client réessaie : la place est reprise (il en reste une) puis confirmée par le webhook.
    const retry = await pay({ kind: "booking", reference: ref, token: payToken("booking", ref) });
    assert.ok(retry.ok, JSON.stringify(retry));
    assert.equal(await seats(sessionId), 1);
    const ok = saspayTransaction(retry.paymentReference, { status: "SUCCESS" });
    assert.equal((await webhook("transaction.success", ok)).status, 200);
    const confirmed = await db.booking.findUniqueOrThrow({ where: { reference: ref }, include: { order: true } });
    assert.equal(confirmed.status, "CONFIRMED");
    assert.equal(confirmed.order?.status, "PAID");
    assert.equal(await seats(sessionId), 1);
    await webhook("transaction.success", ok);
    assert.equal(await seats(sessionId), 1, "jamais compté deux fois");
  });

  test("cours : paiement tardif sur une place reprise par un autre → pas de surréservation, alerte", async () => {
    const sessionId = await createSession(1);
    const refA = await groupBooking(sessionId);
    const a = await pay({ kind: "booking", reference: refA, token: payToken("booking", refA) });
    assert.ok(a.ok);
    const failed = saspayTransaction(a.paymentReference, { status: "FAILED" });
    await webhook("transaction.failed", failed);
    assert.equal(await seats(sessionId), 0);
    const refB = await groupBooking(sessionId);
    assert.equal(await seats(sessionId), 1);
    // SasPay confirme finalement un paiement de A (nouvelle tentative sur la même page).
    const late = saspayTransaction(a.paymentReference, { status: "SUCCESS" });
    assert.equal((await webhook("transaction.success", late)).status, 200);
    const pa = await paymentByRef(a.paymentReference);
    assert.equal(pa.status, "SUCCEEDED");
    assert.equal(reviewOf(pa.rawWebhook), "SEAT_UNAVAILABLE");
    assert.equal((await db.booking.findUniqueOrThrow({ where: { reference: refA } })).status, "EXPIRED");
    assert.equal((await db.booking.findUniqueOrThrow({ where: { reference: refB } })).status, "PENDING_PAYMENT");
    assert.equal(await seats(sessionId), 1, "capacité respectée");
  });

  test("propriété : on ne paie pas l'objet d'un autre (compte, lien signé, devis)", async (t) => {
    const userA = await createAuthUser(`${TAG}-a@example.com`);
    const userB = await createAuthUser(`${TAG}-b@example.com`);
    if (!userA || !userB) return t.skip("comptes de test impossibles à créer sur cette base");
    const v = await createProduct("Protections Compte", 5_000, 10);
    const ref = await shopOrder(v, 1, userA);
    const other = await shopOrder(v, 1);

    assert.equal(((await pay({ kind: "order", reference: ref }, userB)) as { code: string }).code, "NOT_FOUND");
    assert.equal(((await pay({ kind: "order", reference: ref })) as { code: string }).code, "LOGIN_REQUIRED");
    assert.equal(((await pay({ kind: "order", reference: ref, token: payToken("order", other) })) as { code: string }).code, "NOT_FOUND");
    assert.equal(((await pay({ kind: "order", reference: other, token: "order.CMD-2026-0001.9999999999.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" })) as { code: string }).code, "NOT_FOUND");
    assert.equal(((await pay({ kind: "order", reference: other }, userA)) as { code: string }).code, "NOT_FOUND");
    assert.equal(await db.payment.count({ where: { order: { reference: { in: [ref, other] } } } }), 0, "aucun paiement créé");
    const own = await pay({ kind: "order", reference: ref }, userA);
    assert.ok(own.ok);

    const sessionId = await createSession(3);
    const bRef = await groupBooking(sessionId, userA);
    assert.equal(((await pay({ kind: "booking", reference: bRef }, userB)) as { code: string }).code, "NOT_FOUND");
    assert.equal(((await pay({ kind: "booking", reference: bRef, token: payToken("order", ref) })) as { code: string }).code, "NOT_FOUND");
    assert.ok((await pay({ kind: "booking", reference: bRef }, userA)).ok);

    // Devis : payable seulement ACCEPTED, par son propriétaire (compte ou lien de suivi).
    const guestToken = randomUUID().replace(/-/g, "") + "abcdefghijk";
    const quoteRef = `DV-1999-${randomInt(100000, 999999)}`;
    const q = await db.quote.create({
      data: {
        reference: quoteRef,
        profileId: userA,
        contactName: "Entreprise Test",
        contactPhone: "+2250500000000",
        contactEmail: `${TAG}-quote@example.com`,
        message: "Test de paiement",
        status: "PRICED",
        pricedAmount: 150_000,
        pricedAt: new Date(),
        guestTokenHash: hashGuest(guestToken),
      },
      select: { id: true },
    });
    quoteIds.push(q.id);
    assert.equal(((await pay({ kind: "quote", reference: quoteRef }, userA)) as { code: string }).code, "NOT_PAYABLE", "PRICED : pas encore accepté");
    await db.quote.update({ where: { id: q.id }, data: { status: "ACCEPTED", acceptedAt: new Date() } });
    assert.equal(((await pay({ kind: "quote", reference: quoteRef }, userB)) as { code: string }).code, "NOT_FOUND");
    assert.equal(((await pay({ kind: "quote", reference: quoteRef, token: "A".repeat(43) })) as { code: string }).code, "NOT_FOUND");
    const byLink = await pay({ kind: "quote", reference: quoteRef, token: guestToken });
    assert.ok(byLink.ok, JSON.stringify(byLink));
    assert.equal(byLink.amount, 150_000);
    const tx = saspayTransaction(byLink.paymentReference, { status: "SUCCESS" });
    const r = await webhook("transaction.success", tx);
    assert.equal(r.status, 200);
    assert.equal(r.notificationIds.length, 2);
    const paid = await db.quote.findUniqueOrThrow({ where: { id: q.id }, include: { order: true } });
    assert.equal(paid.status, "PAID");
    assert.ok(paid.paidAt);
    assert.equal(paid.order?.status, "PAID");
  });

  test("panne de l'agrégateur, expiration et transaction inconnue", async () => {
    const v = await createProduct("Panne", 2_000, 5);
    const ref = await shopOrder(v, 1);
    failNextCheckout = true;
    const down = await pay({ kind: "order", reference: ref, token: payToken("order", ref) });
    assert.ok(!down.ok && down.code === "PROVIDER");
    const started = await pay({ kind: "order", reference: ref, token: payToken("order", ref) });
    assert.ok(started.ok);
    // Page de paiement abandonnée : le paiement expire (le stock n'a jamais été touché).
    // On vieillit seulement CE paiement (ne jamais avancer l'horloge : cela toucherait les autres paiements de la base).
    await db.payment.update({ where: { reference: started.paymentReference }, data: { createdAt: new Date(Date.now() - 3 * 3_600_000) } });
    const expired = await P.expireStalePayments(new Date(), 30);
    assert.ok(expired >= 1);
    assert.equal((await paymentByRef(started.paymentReference)).status, "EXPIRED");
    assert.equal(await stockOf(v), 5);
    // Transaction inconnue de SasPay → 503 (relivraison) ; sans notre référence → 404.
    transactions.set("tx-inconnue", { id: "tx-inconnue", status: "SUCCESS", requested_amount: "2000.00", currency: "XOF", metadata: {} });
    assert.equal((await webhook("transaction.success", "tx-inconnue")).status, 404);
  });

  test("devis instantané : prix recalculé, acompte 30 % seul payé (frais DEDUCTED), échec puis nouvel essai, confirmé UNE fois", async () => {
    const tomorrow = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const email = `${TAG}-instant@example.com`;
    const r = await I.submitInstantQuote(
      {
        prestation: "flyers",
        flyers: 2_000,
        formula: "FULL_DAY",
        // Tentative de fraude : un montant envoyé par le navigateur est ignoré.
        total: 1,
        deposit: 1,
        zones: [{ commune: "cocody", quartiers: ["Riviera"] }, { commune: "plateau" }],
        message: "Lancement boutique",
        name: "Client Instantané",
        phone: nextPhone(),
        email,
        desiredDate: tomorrow,
        website: "",
        startedAt: Date.now() - 10_000,
      },
      { ip: null, profileId: null, siteUrl: SITE },
    );
    assert.ok(r.ok, JSON.stringify(r));
    assert.ok(r.token, "jeton de paiement sans compte");
    // 2 000 flyers, journée : 4 agents × 25 000 = 100 000 ; −25 % = 75 000 ; acompte 22 500.
    assert.equal(r.details.agents, 4);
    assert.equal(r.details.total, 75_000);
    assert.equal(r.details.deposit, 22_500);
    const q = await db.quote.findUniqueOrThrow({ where: { reference: r.reference }, include: { zones: true } });
    quoteIds.push(q.id);
    assert.equal(q.status, "ACCEPTED");
    assert.equal(q.source, "INSTANT");
    assert.equal(q.pricedAmount, 75_000);
    assert.equal(q.depositAmount, 22_500);
    assert.equal(q.zones.length, 2);
    assert.equal(await db.notification.count({ where: { meta: { path: ["id"], equals: q.id } } }), 2, "emails entreprise + client");

    // 1er essai : seul l'acompte est demandé à SasPay, frais à la charge de l'entreprise ; le paiement échoue.
    const first = await pay({ kind: "quote", reference: r.reference, token: r.token });
    assert.ok(first.ok, JSON.stringify(first));
    assert.equal(first.amount, 22_500);
    const s1 = [...sessions.values()].find((s) => s.metadata.payment_reference === first.paymentReference)!;
    assert.equal(s1.amount, "22500.00");
    assert.equal(s1.fee, "DEDUCTED");
    const failedTx = saspayTransaction(first.paymentReference, { status: "FAILED" });
    assert.equal((await webhook("transaction.failed", failedTx)).status, 200);
    assert.equal((await db.quote.findUniqueOrThrow({ where: { id: q.id } })).status, "ACCEPTED", "demande toujours enregistrée");

    // 2e essai : réussi → réservation CONFIRMED ; webhook rejoué = aucun nouvel effet.
    const second = await pay({ kind: "quote", reference: r.reference, token: r.token });
    assert.ok(second.ok, JSON.stringify(second));
    assert.notEqual(second.paymentReference, first.paymentReference);
    const okTx = saspayTransaction(second.paymentReference, { status: "SUCCESS" });
    const done = await webhook("transaction.success", okTx);
    assert.equal(done.status, 200);
    assert.equal(done.notificationIds.length, 2, "confirmation client + entreprise");
    const replay = await webhook("transaction.success", okTx);
    assert.equal(replay.status, 200);
    assert.equal(replay.notificationIds.length, 0, "webhook rejoué sans double effet");
    const confirmed = await db.quote.findUniqueOrThrow({ where: { id: q.id }, include: { order: true } });
    assert.equal(confirmed.status, "CONFIRMED");
    assert.ok(confirmed.paidAt);
    assert.equal(confirmed.order?.status, "PAID");
    assert.equal(confirmed.order?.totalAmount, 22_500);
    assert.equal(((await pay({ kind: "quote", reference: r.reference, token: r.token })) as { code: string }).code, "ALREADY_PAID");

    // Page de confirmation : lue en base, sans données personnelles.
    const view = await I.getInstantConfirmationView(second.paymentReference);
    assert.ok(view?.confirmed);
    assert.equal(view.reference, r.reference);
    assert.ok(!JSON.stringify(view).includes(email));

    // Caravane : prix indicatif, jamais payable en ligne.
    const c = await I.submitInstantQuote(
      { prestation: "caravane", days: 2, zones: [{ commune: "yopougon" }], name: "Client Caravane", phone: nextPhone(), email: `${TAG}-caravane@example.com`, desiredDate: tomorrow, website: "", startedAt: Date.now() - 10_000 },
      { ip: null, profileId: null, siteUrl: SITE },
    );
    assert.ok(c.ok && !c.payable, JSON.stringify(c));
    const cq = await db.quote.findUniqueOrThrow({ where: { reference: c.reference } });
    quoteIds.push(cq.id);
    assert.equal(cq.status, "REQUESTED");
    assert.equal(cq.pricedAmount, null);
    assert.equal(((await pay({ kind: "quote", reference: c.reference, token: c.token })) as { code: string }).code, "NOT_PAYABLE");
  });

  test("annulation admin : demande en attente (paiement en cours annulé, paiement tardif signalé) et réservation confirmée (acompte à rembourser)", async () => {
    const AQ = await import("@/server/admin/quotes");
    const admin = { id: randomUUID(), role: "ADMIN" } as Parameters<typeof AQ.cancelQuote>[0];
    const tomorrow = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const submit = async (n: number) => {
      const r = await I.submitInstantQuote(
        { prestation: "flyers", flyers: n, formula: "FULL_DAY", zones: [{ commune: "marcory" }], name: "Client Annulation", phone: nextPhone(), email: `${TAG}-annul-${n}@example.com`, desiredDate: tomorrow, website: "", startedAt: Date.now() - 10_000 },
        { ip: null, profileId: null, siteUrl: SITE },
      );
      assert.ok(r.ok, JSON.stringify(r));
      quoteIds.push((await db.quote.findUniqueOrThrow({ where: { reference: r.reference } })).id);
      return r;
    };

    // 1. Demande en attente d'acompte, page de paiement ouverte → annulée.
    const a = await submit(500);
    const started = await pay({ kind: "quote", reference: a.reference, token: a.token });
    assert.ok(started.ok);
    assert.equal((await AQ.cancelQuote(admin, { reference: a.reference, reason: "x" })).ok, false, "motif trop court refusé");
    const res = await AQ.cancelQuote(admin, { reference: a.reference, reason: "Client injoignable" });
    assert.ok(res.ok, JSON.stringify(res));
    const qa = await db.quote.findUniqueOrThrow({ where: { reference: a.reference }, include: { order: true } });
    assert.equal(qa.status, "CANCELLED");
    assert.ok(qa.cancelledAt);
    assert.equal(qa.order?.status, "CANCELLED");
    assert.equal((await paymentByRef(started.paymentReference)).status, "CANCELLED");
    assert.equal(((await pay({ kind: "quote", reference: a.reference, token: a.token })) as { code: string }).code, "NOT_PAYABLE");
    // Le client paie quand même sur l'ancienne page : jamais « confirmé », alerte pour remboursement.
    const late = saspayTransaction(started.paymentReference, { status: "SUCCESS" });
    assert.equal((await webhook("transaction.success", late)).status, 200);
    assert.equal((await db.quote.findUniqueOrThrow({ where: { reference: a.reference } })).status, "CANCELLED");
    assert.equal(reviewOf((await paymentByRef(started.paymentReference)).rawWebhook), "QUOTE_NOT_PAYABLE");
    assert.equal((await AQ.cancelQuote(admin, { reference: a.reference, reason: "Deuxième annulation" })).ok, false, "déjà annulée");

    // 2. Réservation confirmée (acompte payé) → annulée, commande reste payée (remboursement manuel).
    const b = await submit(1_000);
    const p = await pay({ kind: "quote", reference: b.reference, token: b.token });
    assert.ok(p.ok);
    await webhook("transaction.success", saspayTransaction(p.paymentReference, { status: "SUCCESS" }));
    assert.equal((await db.quote.findUniqueOrThrow({ where: { reference: b.reference } })).status, "CONFIRMED");
    const rb = await AQ.cancelQuote(admin, { reference: b.reference, reason: "Événement reporté par le client" });
    assert.ok(rb.ok);
    assert.ok(rb.ok && /rembourser/.test(rb.message));
    const qb = await db.quote.findUniqueOrThrow({ where: { reference: b.reference }, include: { order: true } });
    assert.equal(qb.status, "CANCELLED");
    assert.equal(qb.rejectionReason, "Événement reporté par le client");
    assert.equal(qb.order?.status, "PAID");

    // Liste admin « Annulé » : les deux annulations, la plus récente d'abord, acompte encaissé visible.
    const R = await import("@/server/quotes-read");
    const list = await R.listQuotesForAdmin({ role: "ADMIN" }, { status: "CANCELLED", page: 1 });
    const mine = list.items.filter((q) => [a.reference, b.reference].includes(q.reference));
    assert.deepEqual(mine.map((q) => q.reference), [b.reference, a.reference]);
    assert.equal(R.paidAmountOf(mine[0]!), b.details.deposit);
    assert.equal(mine[0]!.rejectionReason, "Événement reporté par le client");
    const summary = await R.cancelledQuotesSummary({ role: "ADMIN" });
    assert.ok(summary.count >= 2 && summary.paidToRefund >= b.details.deposit + a.details.deposit);
    await assert.rejects(() => R.cancelledQuotesSummary({ role: "CLIENT" }), /réservé à l'administration/);
  });
});
