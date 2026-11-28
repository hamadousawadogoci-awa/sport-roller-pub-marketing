// Tarifs du devis instantané (module pur) : agents arrondis au supérieur, paliers de réduction, acompte 30 %.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { depositFor, flyerDiscountRate, flyerOffer, flyerOffers, hostessOffer, caravanFromPrice } from "@/lib/quotes/instant-pricing";
import { computeInstantDetails, parseInstantDetails } from "@/lib/quotes/instant-details";
import { instantQuoteSchema } from "@/lib/quotes/instant-schema";

describe("devis instantané — tarifs", () => {
  test("paliers de réduction : 0 / 20 / 25 / 30 %", () => {
    assert.equal(flyerDiscountRate(999), 0);
    assert.equal(flyerDiscountRate(1_000), 0.2);
    assert.equal(flyerDiscountRate(1_500), 0.2);
    assert.equal(flyerDiscountRate(1_999), 0.2);
    assert.equal(flyerDiscountRate(2_000), 0.25);
    assert.equal(flyerDiscountRate(4_999), 0.25);
    assert.equal(flyerDiscountRate(5_000), 0.3);
  });

  test("agents arrondis au supérieur et prix par formule", () => {
    const half = flyerOffer(251, "HALF_DAY")!;
    assert.equal(half.agents, 2);
    assert.equal(half.total, 30_000);
    const full = flyerOffer(251, "FULL_DAY")!;
    assert.equal(full.agents, 1);
    assert.equal(full.total, 25_000);
    // 1 000 flyers en demi-journée : 4 × 15 000 = 60 000, −20 % = 48 000, acompte 14 400.
    const o = flyerOffer(1_000, "HALF_DAY")!;
    assert.deepEqual([o.agents, o.subtotal, o.discount, o.total, o.deposit], [4, 60_000, 12_000, 48_000, 14_400]);
    // 5 000 flyers, journée : 10 × 25 000 = 250 000, −30 % = 175 000.
    assert.equal(flyerOffer(5_000, "FULL_DAY")!.total, 175_000);
    assert.equal(flyerOffers(0).length, 0);
    assert.equal(flyerOffers(100_001).length, 0);
  });

  test("acompte arrondi au franc supérieur, montants toujours entiers", () => {
    assert.equal(depositFor(25_001), 7_501);
    for (const n of [1, 333, 1_234, 7_777, 99_999]) {
      for (const o of flyerOffers(n)) for (const v of [o.subtotal, o.discount, o.total, o.deposit]) assert.ok(Number.isInteger(v));
    }
  });

  test("hôtesses et caravane", () => {
    assert.equal(hostessOffer(3, "FULL_DAY", 2)!.total, 150_000);
    assert.equal(hostessOffer(1, "HALF_DAY", 1)!.total, 20_000);
    assert.equal(hostessOffer(0, "HALF_DAY", 1), null);
    assert.equal(caravanFromPrice(2), 520_000);
    const c = computeInstantDetails({ prestation: "caravane", days: 1 })!;
    assert.ok(c.priceIsIndicative);
    assert.equal(c.deposit, 0);
  });

  test("détail enregistré relu à l'identique", () => {
    const d = computeInstantDetails({ prestation: "flyers", flyers: 1_200, formula: "HALF_DAY", slot: "AFTERNOON" })!;
    assert.deepEqual(parseInstantDetails(JSON.parse(JSON.stringify(d))), d);
    assert.equal(parseInstantDetails({ kind: "autre" }), null);
  });

  test("schéma : montant ignoré, demi-journée sans créneau refusée, date d'aujourd'hui refusée", () => {
    const base = { prestation: "flyers", flyers: "500", formula: "HALF_DAY", slot: "MORNING", zones: [{ commune: "abobo" }], name: "Awa", phone: "07 00 00 00 00", email: "A@B.CI", desiredDate: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10), startedAt: 1 };
    const ok = instantQuoteSchema.safeParse({ ...base, total: 1 });
    assert.ok(ok.success);
    assert.ok(!("total" in ok.data));
    assert.equal(ok.data.email, "a@b.ci");
    assert.ok(!instantQuoteSchema.safeParse({ ...base, slot: "" }).success);
    assert.ok(!instantQuoteSchema.safeParse({ ...base, desiredDate: new Date().toISOString().slice(0, 10) }).success);
    assert.ok(!instantQuoteSchema.safeParse({ ...base, zones: [] }).success);
  });
});
