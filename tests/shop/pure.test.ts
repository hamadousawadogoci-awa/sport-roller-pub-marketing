// Boutique — modules purs : totaux FCFA entiers, réglages, statuts, références, panier, résumé, emails. Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AVAILABLE_DISPLAY_CAP,
  computeOrderTotals,
  displayAvailable,
  mergeCartItems,
  variantLabel,
} from "@/lib/shop/totals";
import { DEFAULT_ORDER_HOLD_MINUTES, deliveryFeeFromEnv, orderExpiry, orderHoldMinutes } from "@/lib/shop/settings";
import { isFinalOrderStatus, isOrderStatus, orderStatusLabel, orderStatusLabels, orderStatuses } from "@/lib/shop/status";
import { formatOrderReference, isOrderReference, parseOrderReferenceParam } from "@/lib/shop/reference";
import { buildOrderSummary, type OrderSummaryInput } from "@/lib/shop/summary";
import { clientOrderEmail, companyOrderEmail } from "@/lib/shop/emails";

test("totaux : entiers FCFA, livraison ajoutée seulement si connue, retrait sans frais", () => {
  const lines = [
    { unitPrice: 25_000, quantity: 2 },
    { unitPrice: 7_500, quantity: 3 },
  ];
  const d = computeOrderTotals(lines, "DELIVERY", 2_000);
  assert.deepEqual(d.lines.map((l) => l.lineTotal), [50_000, 22_500]);
  assert.equal(d.subtotal, 72_500);
  assert.equal(d.deliveryFee, 2_000);
  assert.equal(d.totalAmount, 74_500);
  assert.equal(d.deliveryFeePending, false);
  for (const v of [d.subtotal, d.totalAmount, ...d.lines.map((l) => l.lineTotal)]) assert.ok(Number.isSafeInteger(v));

  const pending = computeOrderTotals(lines, "DELIVERY", null);
  assert.equal(pending.deliveryFee, null);
  assert.equal(pending.deliveryFeePending, true);
  assert.equal(pending.totalAmount, 72_500);

  const pickup = computeOrderTotals(lines, "PICKUP", 2_000);
  assert.equal(pickup.deliveryFee, 0);
  assert.equal(pickup.deliveryFeePending, false);
  assert.equal(pickup.totalAmount, 72_500);
});

test("totaux : décimales, négatifs et quantités hors 1..20 refusés", () => {
  assert.throws(() => computeOrderTotals([{ unitPrice: 10.5, quantity: 1 }], "PICKUP", null));
  assert.throws(() => computeOrderTotals([{ unitPrice: -1, quantity: 1 }], "PICKUP", null));
  assert.throws(() => computeOrderTotals([{ unitPrice: 100, quantity: 0 }], "PICKUP", null));
  assert.throws(() => computeOrderTotals([{ unitPrice: 100, quantity: 21 }], "PICKUP", null));
  assert.throws(() => computeOrderTotals([{ unitPrice: 100, quantity: 1 }], "DELIVERY", 1.5));
});

test("frais de livraison : entier ≥ 0 depuis DELIVERY_FEE_FCFA, sinon non défini (jamais inventé)", () => {
  assert.equal(deliveryFeeFromEnv({}), null);
  assert.equal(deliveryFeeFromEnv({ DELIVERY_FEE_FCFA: "" }), null);
  assert.equal(deliveryFeeFromEnv({ DELIVERY_FEE_FCFA: " 1500 " }), 1500);
  assert.equal(deliveryFeeFromEnv({ DELIVERY_FEE_FCFA: "0" }), 0);
  for (const bad of ["-500", "1500.5", "1 500", "abc", "99999999"]) assert.equal(deliveryFeeFromEnv({ DELIVERY_FEE_FCFA: bad }), null, bad);
});

test("délai de paiement : 60 min par défaut, borné", () => {
  assert.equal(orderHoldMinutes({}), DEFAULT_ORDER_HOLD_MINUTES);
  assert.equal(orderHoldMinutes({ ORDER_HOLD_MINUTES: "15" }), 15);
  assert.equal(orderHoldMinutes({ ORDER_HOLD_MINUTES: "1" }), 5);
  assert.equal(orderHoldMinutes({ ORDER_HOLD_MINUTES: "x" }), 60);
  const now = new Date("2026-12-01T10:00:00Z");
  assert.equal(orderExpiry(now, 60).toISOString(), "2026-12-01T11:00:00.000Z");
});

test("statuts : libellés français, livrée ou retirée selon le mode", () => {
  for (const s of orderStatuses) assert.ok(orderStatusLabels[s]);
  assert.equal(orderStatusLabel("PENDING_PAYMENT"), "En attente de paiement");
  assert.equal(orderStatusLabel("FULFILLED", "DELIVERY"), "Livrée");
  assert.equal(orderStatusLabel("FULFILLED", "PICKUP"), "Retirée");
  assert.equal(isOrderStatus("PAID"), true);
  assert.equal(isOrderStatus("paid"), false);
  assert.equal(isFinalOrderStatus("EXPIRED"), true);
  assert.equal(isFinalOrderStatus("PAID"), false);
});

test("références CMD-<année>-<numéro>", () => {
  assert.equal(formatOrderReference(2026, 1), "CMD-2026-0001");
  assert.equal(formatOrderReference(2026, 12345), "CMD-2026-12345");
  assert.ok(isOrderReference("CMD-2026-0001"));
  for (const bad of ["RS-2026-0001", "CMD-26-0001", "CMD-2026-1", "cmd-2026-0001", 42]) assert.equal(isOrderReference(bad), false);
  assert.equal(parseOrderReferenceParam("CMD-2026-0007"), "CMD-2026-0007");
  assert.equal(parseOrderReferenceParam("%E0%A4%A"), null);
});

test("panier : doublons fusionnés, stock affiché plafonné à 10, libellé Produit – taille – couleur", () => {
  assert.deepEqual(
    mergeCartItems([
      { variantId: "a", quantity: 2 },
      { variantId: "b", quantity: 1 },
      { variantId: "a", quantity: 3 },
    ]),
    [
      { variantId: "a", quantity: 5 },
      { variantId: "b", quantity: 1 },
    ],
  );
  assert.equal(displayAvailable(0), 0);
  assert.equal(displayAvailable(4), 4);
  assert.equal(displayAvailable(500), AVAILABLE_DISPLAY_CAP);
  assert.equal(displayAvailable(-3), 0);
  assert.equal(variantLabel("Roller Fitness", "38", "Noir"), "Roller Fitness – 38 – Noir");
  assert.equal(variantLabel("Casque", null, " "), "Casque");
});

const sample: OrderSummaryInput = {
  items: [{ label: "Roller Fitness – 38 – Noir", quantity: 2, unitPrice: 25_000, lineTotal: 50_000 }],
  fulfillmentMode: "DELIVERY",
  zoneName: "Cocody",
  address: "Riviera 3​, villa 12 près de la pharmacie",
  contactName: "Awa Koné",
  contactPhone: "+2250712345678",
  contactEmail: "awa@example.com",
  subtotal: 50_000,
  deliveryFee: null,
  deliveryFeePending: true,
  totalAmount: 50_000,
  expiresAt: "2026-12-01T11:00:00.000Z",
};

test("résumé : montants formatés en FCFA, livraison à confirmer, lien WhatsApp", () => {
  const s = buildOrderSummary(sample, "CMD-2026-0001");
  assert.equal(s.reference, "CMD-2026-0001");
  assert.match(s.text, /50 000 FCFA hors livraison/);
  assert.match(s.text, /à confirmer par notre équipe/);
  assert.match(s.items[0]!.text, /^2 × Roller Fitness – 38 – Noir : 50 000 FCFA \(25 000 FCFA l'unité\)$/);
  assert.ok(s.whatsappHref.startsWith("https://wa.me/"));
  assert.match(s.whatsappText, /réf\. CMD-2026-0001/);
  const pickup = buildOrderSummary({ ...sample, fulfillmentMode: "PICKUP", deliveryFee: 0, deliveryFeePending: false }, null);
  assert.doesNotMatch(pickup.text, /Adresse|Commune/);
  assert.match(pickup.text, /Retrait/);
});

test("emails : l'entreprise reçoit l'adresse, le client jamais de texte libre saisi", () => {
  const company = companyOrderEmail(sample, "CMD-2026-0001");
  const client = clientOrderEmail(sample, "CMD-2026-0001");
  assert.match(company.body, /Riviera 3/);
  assert.match(company.body, /\+225 07 12 34 56 78/);
  assert.doesNotMatch(client.body, /Riviera 3/);
  assert.match(client.body, /CMD-2026-0001/);
  assert.match(client.body, /50 000 FCFA/);
  assert.match(clientOrderEmail({ ...sample, contactName: "Faux\nLien http://x" }, "CMD-2026-0001").body, /^Bonjour,$/m);
});
