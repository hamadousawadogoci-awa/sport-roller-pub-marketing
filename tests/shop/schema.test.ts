// Boutique — validation Zod des commandes et du panier (côté serveur). Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { cartItemsSchema, orderRequestSchema } from "@/lib/validation";

const V1 = "cmvariantaaaaaaaaaaaaaaaa1";
const V2 = "cmvariantbbbbbbbbbbbbbbbb2";

const base = (extra: Record<string, unknown> = {}) => ({
  items: [{ variantId: V1, quantity: 2 }],
  contactName: " Awa Koné ",
  contactPhone: "07 12 34 56 78",
  contactEmail: " Awa.Kone@Example.COM ",
  fulfillmentMode: "PICKUP",
  consentContact: true,
  website: "",
  startedAt: Date.now() - 10_000,
  ...extra,
});

function errors(input: unknown): Record<string, string> {
  const r = orderRequestSchema.safeParse(input);
  assert.equal(r.success, false, "la validation aurait dû échouer");
  const out: Record<string, string> = {};
  for (const i of r.error!.issues) out[i.path.join(".")] ??= i.message;
  return out;
}

test("commande valide : téléphone +225, email en minuscules, prix/total/statut injectés ignorés", () => {
  const r = orderRequestSchema.parse(
    base({
      items: [{ variantId: V1, quantity: "2", price: 1, unitPrice: 1, lineTotal: 1 }],
      totalAmount: 1,
      subtotal: 1,
      status: "PAID",
      deliveryFee: 0,
      profileId: "00000000-0000-0000-0000-000000000000",
    }),
  );
  assert.equal(r.contactPhone, "+2250712345678");
  assert.equal(r.contactEmail, "awa.kone@example.com");
  assert.equal(r.contactName, "Awa Koné");
  assert.deepEqual(r.items, [{ variantId: V1, quantity: 2 }]);
  for (const k of ["totalAmount", "subtotal", "status", "deliveryFee", "profileId"]) assert.equal(k in r, false, k);
});

test("retrait : commune et adresse envoyées ignorées", () => {
  const r = orderRequestSchema.parse(base({ zoneSlug: "cocody", address: "Riviera 3, villa 12" }));
  assert.equal(r.zoneSlug, undefined);
  assert.equal(r.address, undefined);
});

test("livraison sans adresse ni commune refusée", () => {
  const e = errors(base({ fulfillmentMode: "DELIVERY" }));
  assert.ok(e.zoneSlug);
  assert.ok(e.address);
  const ok = orderRequestSchema.parse(base({ fulfillmentMode: "DELIVERY", zoneSlug: "cocody", address: "Riviera 3, villa 12" }));
  assert.equal(ok.zoneSlug, "cocody");
});

test("quantités 1..20, 20 lignes max, doublons fusionnés (somme ≤ 20)", () => {
  assert.ok(errors(base({ items: [{ variantId: V1, quantity: 0 }] }))["items.0.quantity"]);
  assert.ok(errors(base({ items: [{ variantId: V1, quantity: 21 }] }))["items.0.quantity"]);
  assert.ok(errors(base({ items: [{ variantId: V1, quantity: 1.5 }] }))["items.0.quantity"]);
  assert.ok(errors(base({ items: [] })).items);
  const many = Array.from({ length: 21 }, (_, i) => ({ variantId: `cmvariant${String(i).padStart(17, "0")}`, quantity: 1 }));
  assert.ok(errors(base({ items: many })).items);
  const merged = cartItemsSchema.parse([
    { variantId: V1, quantity: 2 },
    { variantId: V2, quantity: 1 },
    { variantId: V1, quantity: 3 },
  ]);
  assert.deepEqual(merged, [
    { variantId: V1, quantity: 5 },
    { variantId: V2, quantity: 1 },
  ]);
  assert.equal(cartItemsSchema.safeParse([{ variantId: V1, quantity: 15 }, { variantId: V1, quantity: 6 }]).success, false);
  assert.equal(cartItemsSchema.safeParse([{ variantId: "<script>", quantity: 1 }]).success, false);
});

test("consentement, piège à robots, téléphone étranger", () => {
  assert.ok(errors(base({ consentContact: false })).consentContact);
  assert.ok(errors(base({ website: "http://spam" })).website);
  assert.ok(errors(base({ contactPhone: "+33 6 12 34 56 78" })).contactPhone);
  assert.ok(errors(base({ fulfillmentMode: "DRONE" })).fulfillmentMode);
});
