// Tests RÉELS en base de la boutique (règles n° 2, 6, 7 et 8) : catalogue, panier, commande, stock au paiement, accès.
// Lancement : npm test (base de .env.local). Les tests créent leurs propres produits ; tout est effacé à la fin.
// Prérequis : migration 20261128000000_shop_orders appliquée (npm run db:migrate) et communes en base (npm run db:seed).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

type Orders = typeof import("@/server/orders");
type Read = typeof import("@/server/orders-read");
type Products = typeof import("@/server/products");
type Db = (typeof import("@/lib/db"))["db"];

const enabled = Boolean(process.env.DATABASE_URL);
const TAG = `t${randomUUID().slice(0, 8)}`;
const phoneBase = randomInt(10_000_000, 80_000_000);
let seq = 0;

let db: Db;
let O: Orders;
let R: Read;
let P: Products;
let year: number;
let counterBefore: number | null = null;
let ready = false;
const productIds: string[] = [];
const zoneIds: string[] = [];
const authUserIds: string[] = [];

const ctx = (extra: Partial<{ ip: string | null; profileId: string | null; deliveryFee: number | null }> = {}) => ({
  ip: null,
  profileId: null,
  deliveryFee: null,
  ...extra,
});

function input(items: object[], extra: Record<string, unknown> = {}) {
  const n = seq++;
  return {
    items,
    contactName: "Client Test",
    contactPhone: `05${String(phoneBase + n).padStart(8, "0")}`,
    contactEmail: `${TAG}-${n}@example.com`,
    fulfillmentMode: "PICKUP",
    consentContact: true,
    website: "",
    startedAt: Date.now() - 10_000,
    ...extra,
  };
}

type VariantSpec = { price: number; stock: number; size?: string; color?: string; isActive?: boolean };

/** Produit de test (slug préfixé par TAG) avec ses variantes ; renvoie les identifiants des variantes dans l'ordre. */
async function createProduct(name: string, variants: VariantSpec[], opts: { isActive?: boolean; category?: string } = {}) {
  const slugPart = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const p = await db.product.create({
    data: {
      slug: `${TAG}-${slugPart}`,
      name: `${name} ${TAG}`,
      description: "Produit de test",
      category: opts.category ?? `Catégorie ${TAG}`,
      images: ["/media/test.webp"],
      isActive: opts.isActive ?? true,
      variants: {
        create: variants.map((v, i) => ({
          sku: `${TAG}-${slugPart}-${i}`,
          price: v.price,
          stock: v.stock,
          size: v.size ?? null,
          color: v.color ?? null,
          isActive: v.isActive ?? true,
        })),
      },
    },
    select: { id: true, slug: true, variants: { select: { id: true, sku: true }, orderBy: { sku: "asc" } } },
  });
  productIds.push(p.id);
  return { id: p.id, slug: p.slug, variantIds: p.variants.map((v) => v.id) };
}

const stockOf = async (variantId: string) =>
  (await db.productVariant.findUniqueOrThrow({ where: { id: variantId }, select: { stock: true } })).stock;
const orderByRef = (reference: string) => db.order.findUniqueOrThrow({ where: { reference }, include: { items: true } });

async function order(items: { variantId: string; quantity: number }[], extra: Record<string, unknown> = {}, c = ctx()) {
  const r = await O.submitOrderRequest(input(items, extra), c);
  return r;
}

async function createAuthUser(email: string, confirmed: boolean): Promise<string | null> {
  const id = randomUUID();
  try {
    await db.$executeRaw`INSERT INTO auth.users ("id", "email", "email_confirmed_at") VALUES (${id}::uuid, ${email}, ${confirmed ? new Date() : null})`;
    authUserIds.push(id);
    await db.profile.upsert({ where: { id }, update: {}, create: { id, email } });
    return id;
  } catch (e) {
    console.warn("[test] compte de test impossible à créer :", e instanceof Error ? e.message : e);
    return null;
  }
}

describe("boutique en base", { skip: !enabled && "DATABASE_URL absent" }, () => {
  before(async () => {
    ({ db } = await import("@/lib/db"));
    O = await import("@/server/orders");
    R = await import("@/server/orders-read");
    P = await import("@/server/products");
    const col = await db.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'stockCommittedAt'`;
    if (!col[0]?.n) throw new Error("Migration 20261128000000_shop_orders non appliquée : lancer npm run db:migrate.");
    year = (await import("@/lib/dates")).abidjanYear();
    const c = await db.referenceCounter.findUnique({ where: { prefix_year: { prefix: "CMD", year } } });
    counterBefore = c?.value ?? null;
    ready = true;
  });

  after(async () => {
    if (!db) return;
    if (!ready) return db.$disconnect();
    const orders = await db.order.findMany({
      where: { OR: [{ contactEmail: { startsWith: `${TAG}-` } }, { items: { some: { variant: { productId: { in: productIds } } } } }] },
      select: { id: true },
    });
    const ids = orders.map((o) => o.id);
    if (ids.length) await db.$executeRaw`DELETE FROM "notifications" WHERE "meta"->>'id' = ANY(${ids})`;
    await db.order.deleteMany({ where: { id: { in: ids } } });
    await db.product.deleteMany({ where: { id: { in: productIds } } });
    await db.zone.deleteMany({ where: { id: { in: zoneIds } } });
    if (authUserIds.length) {
      await db.profile.deleteMany({ where: { id: { in: authUserIds } } });
      await db.$executeRaw`DELETE FROM auth.users WHERE "id" = ANY(${authUserIds}::uuid[])`;
    }
    if (counterBefore === null) await db.referenceCounter.deleteMany({ where: { prefix: "CMD", year } });
    else await db.referenceCounter.update({ where: { prefix_year: { prefix: "CMD", year } }, data: { value: counterBefore } });
    const left = await db.order.count({ where: { contactEmail: { startsWith: `${TAG}-` } } });
    const leftProducts = await db.product.count({ where: { slug: { startsWith: `${TAG}-` } } });
    assert.equal(left + leftProducts, 0, "données de test restantes");
    await db.$disconnect();
  });

  test("catalogue : produits et variantes actifs seulement, stock plafonné à 10, aucun champ interne", async () => {
    const shown = await createProduct("Roller Fitness", [
      { price: 45_000, stock: 50, size: "38", color: "Noir" },
      { price: 40_000, stock: 0, size: "36", color: "Noir" },
      { price: 30_000, stock: 5, size: "34", isActive: false },
    ]);
    await createProduct("Casque cache", [{ price: 10_000, stock: 3 }], { isActive: false });
    await createProduct("Sans variante active", [{ price: 10_000, stock: 3, isActive: false }]);

    const list = await P.listProducts({ category: `Catégorie ${TAG}` });
    assert.deepEqual(list.map((p) => p.slug), [shown.slug]);
    const p = list[0]!;
    assert.deepEqual(Object.keys(p).sort(), ["category", "description", "id", "images", "name", "priceFrom", "slug", "variants"]);
    assert.equal(p.priceFrom, 40_000);
    assert.equal(p.variants.length, 2);
    for (const v of p.variants) {
      assert.deepEqual(Object.keys(v).sort(), ["available", "color", "id", "price", "size", "sku"]);
      assert.ok(Number.isInteger(v.price));
    }
    assert.deepEqual(p.variants.map((v) => v.available).sort((a, b) => a - b), [0, 10]);

    assert.equal((await P.getProductBySlug(shown.slug))?.id, shown.id);
    assert.equal(await P.getProductBySlug(`${TAG}-casque-cache`), null);
    assert.equal(await P.getProductBySlug("../etc"), null);
    assert.ok((await P.listCategories()).includes(`Catégorie ${TAG}`));
  });

  test("panier recalculé en base : prix injecté ignoré, quantité réduite, rupture et article retiré signalés", async () => {
    const prod = await createProduct("Protections", [
      { price: 12_500, stock: 3, size: "M" },
      { price: 9_000, stock: 0, size: "S" },
      { price: 8_000, stock: 9, size: "L", isActive: false },
    ]);
    const [ok, empty, inactive] = prod.variantIds as [string, string, string];
    const r = await O.priceCartItems(
      [
        { variantId: ok, quantity: 5, price: 1, unitPrice: 1 },
        { variantId: empty, quantity: 1 },
        { variantId: inactive, quantity: 1 },
        { variantId: "cmzzzzzzzzzzzzzzzzzzzzzzz", quantity: 1 },
      ],
      { deliveryFee: null },
    );
    assert.ok(r.ok);
    assert.equal(r.lines.length, 1);
    const line = r.lines[0]!;
    assert.equal(line.unitPrice, 12_500);
    assert.equal(line.quantity, 3);
    assert.equal(line.lineTotal, 37_500);
    assert.equal(line.label, `Protections ${TAG} – M`);
    assert.equal(r.subtotal, 37_500);
    assert.deepEqual(r.issues.map((i) => i.kind).sort(), ["OUT_OF_STOCK", "REDUCED", "REMOVED", "REMOVED"]);
    assert.ok(r.issues.every((i) => i.message.length > 0));
    assert.equal(r.deliveryFee, null);
    const bad = await O.priceCartItems([{ variantId: ok, quantity: 0 }]);
    assert.ok(!bad.ok && bad.code === "VALIDATION");
  });

  test("commande : prix, total et statut lus en base ; stock NON décrémenté ; notifications client + entreprise", async () => {
    const prod = await createProduct("Roues", [{ price: 15_000, stock: 4, color: "Vert" }]);
    const v = prod.variantIds[0]!;
    const zone = await db.zone.findUniqueOrThrow({ where: { slug: "cocody" }, select: { id: true } });
    const r = await O.submitOrderRequest(
      input([{ variantId: v, quantity: 2, unitPrice: 1, price: 1 }], {
        fulfillmentMode: "DELIVERY",
        zoneSlug: "cocody",
        address: "Riviera 3, villa 12",
        totalAmount: 1,
        subtotal: 1,
        status: "PAID",
        paidAt: new Date().toISOString(),
        deliveryFee: 0,
        profileId: randomUUID(),
      }),
      ctx({ deliveryFee: 2_000 }),
    );
    assert.ok(r.ok, JSON.stringify(r));
    assert.match(r.reference, /^CMD-\d{4}-\d{4,}$/);
    assert.equal(r.subtotal, 30_000);
    assert.equal(r.deliveryFee, 2_000);
    assert.equal(r.totalAmount, 32_000);
    assert.equal(r.deliveryFeePending, false);
    const row = await orderByRef(r.reference);
    assert.equal(row.status, "PENDING_PAYMENT");
    assert.equal(row.kind, "SHOP");
    assert.equal(row.paidAt, null);
    assert.equal(row.profileId, null);
    assert.equal(row.totalAmount, 32_000);
    assert.equal(row.subtotalAmount, 30_000);
    assert.equal(row.zoneId, zone.id);
    assert.equal(row.consentContact, true);
    assert.ok(row.expiresAt && row.expiresAt > new Date());
    assert.deepEqual(
      row.items.map((i) => [i.label, i.quantity, i.unitPrice, i.lineTotal]),
      [[`Roues ${TAG} – Vert`, 2, 15_000, 30_000]],
    );
    assert.equal(await stockOf(v), 4, "le stock ne bouge qu'au paiement");
    const notifs = await db.notification.findMany({ where: { meta: { path: ["id"], equals: row.id } }, select: { status: true, meta: true } });
    assert.equal(notifs.length, 2);
    assert.ok(notifs.every((n) => n.status === "PENDING"));

    // Livraison non chiffrée : total hors livraison, signalé.
    const pending = await order([{ variantId: v, quantity: 1 }], { fulfillmentMode: "DELIVERY", zoneSlug: "cocody", address: "Angré 8e tranche" });
    assert.ok(pending.ok && pending.deliveryFeePending && pending.deliveryFee === null && pending.totalAmount === 15_000);
    assert.match(pending.summary.text, /hors livraison/);
  });

  test("variante à stock nul, stock insuffisant ou retirée : commande refusée (OUT_OF_STOCK + articles)", async () => {
    const prod = await createProduct("Casque", [
      { price: 20_000, stock: 0, size: "S" },
      { price: 20_000, stock: 1, size: "M" },
    ]);
    const [zero, one] = prod.variantIds as [string, string];
    const r1 = await order([{ variantId: zero, quantity: 1 }]);
    assert.ok(!r1.ok && r1.code === "OUT_OF_STOCK");
    assert.equal(r1.items?.[0]?.reason, "OUT_OF_STOCK");
    const r2 = await order([{ variantId: one, quantity: 2 }]);
    assert.ok(!r2.ok && r2.code === "OUT_OF_STOCK" && r2.items?.[0]?.reason === "INSUFFICIENT" && r2.items[0].available === 1);
    await db.productVariant.update({ where: { id: one }, data: { isActive: false } });
    const r3 = await order([{ variantId: one, quantity: 1 }]);
    assert.ok(!r3.ok && r3.code === "OUT_OF_STOCK" && r3.items?.[0]?.reason === "REMOVED");
    assert.equal(await db.order.count({ where: { items: { some: { productVariantId: { in: prod.variantIds } } } } }), 0);
  });

  test("livraison : sans adresse/commune refusée, commune non desservie ou inconnue refusée", async () => {
    const prod = await createProduct("Gourde", [{ price: 3_000, stock: 5 }]);
    const v = prod.variantIds[0]!;
    const noAddress = await order([{ variantId: v, quantity: 1 }], { fulfillmentMode: "DELIVERY" });
    assert.ok(!noAddress.ok && noAddress.code === "VALIDATION" && noAddress.errors?.address && noAddress.errors.zoneSlug);
    const zone = await db.zone.create({ data: { slug: `test-${TAG}`, name: "Commune test", isServed: false }, select: { id: true } });
    zoneIds.push(zone.id);
    for (const zoneSlug of [`test-${TAG}`, "commune-inconnue"]) {
      const r = await order([{ variantId: v, quantity: 1 }], { fulfillmentMode: "DELIVERY", zoneSlug, address: "Rue 12, porte bleue" });
      assert.ok(!r.ok && r.code === "ZONE" && r.errors?.zoneSlug);
    }
  });

  test("20 paiements confirmés simultanément sur un stock de 3 : 3 acceptés, stock final 0, jamais négatif", async () => {
    const prod = await createProduct("Roller Edition", [{ price: 60_000, stock: 3, size: "40" }]);
    const v = prod.variantIds[0]!;
    const refs: string[] = [];
    for (let i = 0; i < 20; i++) {
      const r = await order([{ variantId: v, quantity: 1 }]);
      assert.ok(r.ok, JSON.stringify(r));
      refs.push(r.reference);
    }
    assert.equal(await stockOf(v), 3);
    const ids = await Promise.all(refs.map(async (ref) => (await orderByRef(ref)).id));
    const results = await Promise.all(ids.map((id) => O.confirmOrderPayment(id)));
    assert.equal(results.filter((r) => r.ok && r.changed).length, 3);
    const refused = results.filter((r) => !r.ok);
    assert.equal(refused.length, 17);
    for (const r of refused) assert.ok(!r.ok && r.reason === "INSUFFICIENT_STOCK" && r.items?.[0]?.variantId === v);
    assert.equal(await stockOf(v), 0);
    const statuses = await db.order.groupBy({ by: ["status"], where: { id: { in: ids } }, _count: true });
    const count = Object.fromEntries(statuses.map((s) => [s.status, s._count]));
    assert.deepEqual(count, { PAID: 3, PENDING_PAYMENT: 17 });
    // Les commandes refusées n'ont rien modifié (rollback complet).
    const untouched = await db.order.findMany({ where: { id: { in: ids }, status: "PENDING_PAYMENT" }, select: { paidAt: true, stockCommittedAt: true } });
    assert.ok(untouched.every((o) => o.paidAt === null && o.stockCommittedAt === null));
  });

  test("rollback : une ligne en manque annule tout (aucune autre variante décrémentée)", async () => {
    const prod = await createProduct("Lot", [{ price: 1_000, stock: 5, size: "A" }, { price: 2_000, stock: 2, size: "B" }]);
    const [a, b] = prod.variantIds as [string, string];
    const r = await order([{ variantId: a, quantity: 2 }, { variantId: b, quantity: 2 }]);
    assert.ok(r.ok);
    await db.productVariant.update({ where: { id: b }, data: { stock: 1 } });
    const id = (await orderByRef(r.reference)).id;
    const c = await O.confirmOrderPayment(id);
    assert.ok(!c.ok && c.reason === "INSUFFICIENT_STOCK");
    assert.equal(await stockOf(a), 5);
    assert.equal(await stockOf(b), 1);
    assert.equal((await orderByRef(r.reference)).status, "PENDING_PAYMENT");
  });

  test("paiement confirmé deux fois (et en simultané) : un seul décrément, notifications une seule fois", async () => {
    const prod = await createProduct("Genouillères", [{ price: 8_000, stock: 10 }]);
    const v = prod.variantIds[0]!;
    const r = await order([{ variantId: v, quantity: 3 }]);
    assert.ok(r.ok);
    const id = (await orderByRef(r.reference)).id;
    const [c1, c2] = await Promise.all([O.confirmOrderPayment(id), O.confirmOrderPayment(id)]);
    const c3 = await O.confirmOrderPayment(id);
    assert.equal([c1, c2, c3].filter((c) => c.ok && c.changed).length, 1);
    const changed = [c1, c2].find((c) => c.ok && c.changed);
    assert.ok(changed && changed.ok && changed.notificationIds.length === 2);
    assert.ok(c3.ok && !c3.changed && c3.status === "PAID" && c3.notificationIds.length === 0);
    assert.equal(await stockOf(v), 7);
    const row = await orderByRef(r.reference);
    assert.equal(row.status, "PAID");
    assert.ok(row.paidAt && row.stockCommittedAt);
    assert.equal((await O.confirmOrderPayment("inconnu")).ok, false);
  });

  test("annulation d'une commande payée : stock remis une seule fois ; non payée : cancelOrder sans stock", async () => {
    const prod = await createProduct("Coudières", [{ price: 7_000, stock: 6 }]);
    const v = prod.variantIds[0]!;
    const paid = await order([{ variantId: v, quantity: 2 }]);
    const unpaid = await order([{ variantId: v, quantity: 1 }]);
    assert.ok(paid.ok && unpaid.ok);
    const paidId = (await orderByRef(paid.reference)).id;
    const unpaidId = (await orderByRef(unpaid.reference)).id;

    assert.ok((await O.confirmOrderPayment(paidId)).ok);
    assert.equal(await stockOf(v), 4);
    const cancelPaid = await O.cancelOrder(paidId);
    assert.ok(!cancelPaid.ok && cancelPaid.reason === "PAID");
    const restocks = await Promise.all([O.restockOrder(paidId), O.restockOrder(paidId), O.restockOrder(paidId)]);
    assert.equal(restocks.filter((x) => x.ok && x.changed).length, 1);
    assert.equal(await stockOf(v), 6);
    const row = await orderByRef(paid.reference);
    assert.equal(row.status, "CANCELLED");
    assert.ok(row.stockRestoredAt && row.cancelledAt);
    assert.ok((await O.restockOrder(paidId)).ok);
    assert.equal(await stockOf(v), 6);
    // Paiement reçu après annulation : refusé (remboursement à l'étape 8), stock intact.
    const late = await O.confirmOrderPayment(paidId);
    assert.ok(!late.ok && late.reason === "CANCELLED");
    assert.equal(await stockOf(v), 6);

    const notPaid = await O.restockOrder(unpaidId);
    assert.ok(!notPaid.ok && notPaid.reason === "NOT_PAID");
    const [x1, x2] = await Promise.all([O.cancelOrder(unpaidId), O.cancelOrder(unpaidId)]);
    assert.equal([x1, x2].filter((x) => x.ok && x.changed).length, 1);
    assert.equal(await stockOf(v), 6);
  });

  test("commandes non payées à temps : EXPIRED (idempotent), aucun stock touché ; paiement tardif accepté si stock", async () => {
    const prod = await createProduct("Sac", [{ price: 5_000, stock: 2 }]);
    const v = prod.variantIds[0]!;
    const r = await order([{ variantId: v, quantity: 1 }]);
    assert.ok(r.ok);
    await db.order.update({ where: { reference: r.reference }, data: { expiresAt: new Date(Date.now() - 60_000) } });
    await Promise.all([O.releaseExpiredOrders(), O.releaseExpiredOrders()]);
    const row = await orderByRef(r.reference);
    assert.equal(row.status, "EXPIRED");
    assert.equal(await stockOf(v), 2);
    const late = await O.confirmOrderPayment(row.id);
    assert.ok(late.ok && late.changed);
    assert.equal(await stockOf(v), 1);
  });

  test("anti-spam : 3 commandes par IP en 10 min ; piège à robots", async () => {
    const prod = await createProduct("Bouchons", [{ price: 500, stock: 50 }]);
    const v = prod.variantIds[0]!;
    const ip = `203.0.113.${randomInt(1, 250)}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await order([{ variantId: v, quantity: 1 }], {}, ctx({ ip })));
    if (process.env.QUOTE_IP_SALT) {
      assert.deepEqual(results.map((r) => r.ok), [true, true, true, false]);
      const last = results[3];
      assert.ok(last && !last.ok && last.code === "RATE_LIMIT");
    }
    const bot = await order([{ variantId: v, quantity: 1 }], { website: "x" });
    assert.ok(!bot.ok && bot.code === "SPAM");
    const tooFast = await order([{ variantId: v, quantity: 1 }], { startedAt: Date.now() });
    assert.ok(!tooFast.ok && tooFast.code === "SPAM");
  });

  test("espace client : chacun ne lit que ses commandes ; rattachement par email confirmé seulement", async (t) => {
    const emailA = `${TAG}-owner@example.com`;
    const userA = await createAuthUser(emailA, true);
    const userB = await createAuthUser(`${TAG}-other@example.com`, true);
    const userC = await createAuthUser(`${TAG}-unconfirmed@example.com`, false);
    if (!userA || !userB || !userC) return t.skip("comptes de test impossibles à créer sur cette base");
    const prod = await createProduct("Tee-shirt", [{ price: 6_000, stock: 20, size: "L" }]);
    const v = prod.variantIds[0]!;

    const own = await order([{ variantId: v, quantity: 2 }], {}, ctx({ profileId: userA }));
    assert.ok(own.ok);
    const listA = await R.listProfileOrders({ id: userA });
    assert.deepEqual(listA.map((o) => o.reference), [own.reference]);
    const item = listA[0]!;
    for (const k of ["id", "ipHash", "profileId", "consentContact", "contactPhone", "stockCommittedAt", "stockRestoredAt", "kind"]) {
      assert.equal(k in item, false, k);
    }
    assert.equal(item.statusLabel, "En attente de paiement");
    assert.equal(item.totalAmount, 12_000);
    assert.equal(item.items[0]?.productSlug, prod.slug);
    for (const i of item.items) assert.deepEqual(Object.keys(i).sort(), ["label", "lineTotal", "productSlug", "quantity", "unitPrice"]);

    assert.equal(await R.getProfileOrder({ id: userB }, own.reference), null);
    assert.deepEqual(await R.listProfileOrders({ id: userB }), []);
    assert.ok(await R.getProfileOrder({ id: userA }, own.reference));
    assert.equal(await R.getProfileOrder({ id: userA }, "n'importe quoi"), null);

    const guest = await order([{ variantId: v, quantity: 1 }], { contactEmail: emailA });
    const guestUnconfirmed = await order([{ variantId: v, quantity: 1 }], { contactEmail: `${TAG}-unconfirmed@example.com` });
    assert.ok(guest.ok && guestUnconfirmed.ok);
    assert.equal(await R.attachGuestOrdersToProfile({ id: userC }), 0);
    assert.equal(await R.attachGuestOrdersToProfile({ id: userA }), 1);
    assert.equal((await R.listProfileOrders({ id: userA })).length, 2);
    assert.equal((await orderByRef(guestUnconfirmed.reference)).profileId, null);
  });

  test("la base refuse un total ou une ligne incohérents (contraintes CHECK)", async () => {
    const base = {
      reference: `CMD-1999-${randomInt(100000, 999999)}`,
      kind: "SHOP" as const,
      contactName: "Test",
      contactPhone: "+2250500000000",
      contactEmail: `${TAG}-check@example.com`,
      fulfillmentMode: "PICKUP" as const,
      subtotalAmount: 1000,
      totalAmount: 1000,
    };
    await assert.rejects(db.order.create({ data: { ...base, totalAmount: 1 } }));
    await assert.rejects(db.order.create({ data: { ...base, contactEmail: `${TAG}-UPPER@example.com` } }));
    await assert.rejects(db.order.create({ data: { ...base, fulfillmentMode: "DELIVERY" } }));
    await assert.rejects(db.order.create({ data: { ...base, status: "PAID" } }));
    await assert.rejects(
      db.order.create({ data: { ...base, items: { create: [{ label: "X", quantity: 2, unitPrice: 500, lineTotal: 999 }] } } }),
    );
    assert.equal(await db.order.count({ where: { contactEmail: { startsWith: `${TAG}-check` } } }), 0);
  });
});
