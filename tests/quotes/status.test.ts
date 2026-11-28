// Cycle de vie d'un devis. Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { canTransition, isFinalStatus, quoteStatusLabels, quoteStatuses, type QuoteActor } from "@/lib/quotes/status";

const actors: QuoteActor[] = ["admin", "client", "webhook"];

test("libellés en français", () => {
  assert.deepEqual(quoteStatusLabels, {
    REQUESTED: "Demande reçue",
    PRICED: "Prix proposé",
    ACCEPTED: "Accepté",
    PAID: "Payé",
    REJECTED: "Refusé",
    CONFIRMED: "Confirmé (acompte payé)",
    CANCELLED: "Annulé",
  });
});

test("devis instantané : acompte → CONFIRMED par le webhook seulement ; annulation par l'entreprise", () => {
  assert.ok(canTransition("ACCEPTED", "CONFIRMED", "webhook"));
  assert.ok(!canTransition("ACCEPTED", "CONFIRMED", "admin"));
  assert.ok(!canTransition("ACCEPTED", "CONFIRMED", "client"));
  assert.ok(canTransition("CONFIRMED", "CANCELLED", "admin"));
  assert.ok(!canTransition("CONFIRMED", "CANCELLED", "client"));
});

test("transitions autorisées", () => {
  assert.ok(canTransition("REQUESTED", "PRICED", "admin"));
  assert.ok(canTransition("REQUESTED", "REJECTED", "admin"));
  assert.ok(canTransition("PRICED", "ACCEPTED", "client"));
  assert.ok(canTransition("PRICED", "REJECTED", "admin"));
  assert.ok(canTransition("PRICED", "REJECTED", "client"));
  assert.ok(canTransition("ACCEPTED", "PAID", "webhook"));
});

test("payé uniquement par le webhook (jamais l'admin ni le client)", () => {
  assert.equal(canTransition("ACCEPTED", "PAID", "admin"), false);
  assert.equal(canTransition("ACCEPTED", "PAID", "client"), false);
  for (const from of quoteStatuses) {
    if (from === "ACCEPTED") continue;
    for (const a of actors) assert.equal(canTransition(from, "PAID", a), false, `${from} → PAID par ${a}`);
  }
});

test("pas de raccourci : demande reçue → accepté ou payé interdit", () => {
  for (const a of actors) {
    assert.equal(canTransition("REQUESTED", "ACCEPTED", a), false);
    assert.equal(canTransition("REQUESTED", "PAID", a), false);
  }
});

test("le client ne fixe pas le prix", () => {
  assert.equal(canTransition("REQUESTED", "PRICED", "client"), false);
});

test("payé et refusé sont définitifs ; pas de retour en arrière", () => {
  assert.ok(isFinalStatus("PAID"));
  assert.ok(isFinalStatus("REJECTED"));
  for (const to of quoteStatuses) {
    for (const a of actors) {
      assert.equal(canTransition("PAID", to, a), false);
      assert.equal(canTransition("REJECTED", to, a), false);
    }
  }
  assert.equal(canTransition("PRICED", "REQUESTED", "admin"), false);
  assert.equal(canTransition("ACCEPTED", "PRICED", "admin"), false);
  assert.equal(canTransition("ACCEPTED", "REJECTED", "admin"), false);
});
