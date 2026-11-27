// Réponse du client à un devis chiffré (accepter / refuser) : règles pures. Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkClientDecision,
  clientQuoteDecisionEmail,
  clientRejectionReason,
  companyQuoteDecisionEmail,
  isQuoteExpired,
  quoteDecisionSchema,
  showDecisionButtons,
  showQuotePayButton,
} from "@/lib/quotes/decision";
import { quoteStatuses } from "@/lib/quotes/status";

const NOW = new Date("2026-11-26T12:00:00Z");
const LATER = new Date("2026-12-31T23:59:59Z");
const BEFORE = new Date("2026-11-01T00:00:00Z");
const TOKEN = "A".repeat(43);

test("schéma : référence, choix et jeton validés ; aucun montant ni champ inconnu accepté", () => {
  assert.ok(quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "accept" }).success);
  assert.ok(quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "reject", token: TOKEN, reason: " trop cher " }).success);
  assert.equal(quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "accept", amount: 1 }).success, false, "montant refusé");
  assert.equal(quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "accept", status: "PAID" }).success, false);
  assert.equal(quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "pay" }).success, false);
  assert.equal(quoteDecisionSchema.safeParse({ reference: "CMD-2026-0001", decision: "accept" }).success, false);
  assert.equal(quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "accept", token: "court" }).success, false);
  assert.equal(quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "reject", reason: "x".repeat(501) }).success, false);
  assert.equal(quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "accept", reason: "non" }).success, false, "pas de motif pour accepter");
  const blank = quoteDecisionSchema.safeParse({ reference: "DV-2026-0001", decision: "reject", reason: "   " });
  assert.ok(blank.success);
  assert.equal(blank.data.reason, undefined);
});

test("seul un devis PRICED attend une réponse (acceptation et refus)", () => {
  for (const status of quoteStatuses) {
    const q = { status, pricedAmount: 150_000, validUntil: LATER };
    assert.equal(checkClientDecision(q, "accept", NOW).ok, status === "PRICED", `accepter depuis ${status}`);
    assert.equal(checkClientDecision(q, "reject", NOW).ok, status === "PRICED", `refuser depuis ${status}`);
  }
});

test("accepter : prix valide et devis encore valable ; refuser reste possible après la date", () => {
  const expired = { status: "PRICED" as const, pricedAmount: 150_000, validUntil: BEFORE };
  const r = checkClientDecision(expired, "accept", NOW);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.code, "EXPIRED");
  assert.ok(checkClientDecision(expired, "reject", NOW).ok);
  for (const pricedAmount of [null, 0, -5, 10.5]) {
    const n = checkClientDecision({ status: "PRICED", pricedAmount, validUntil: LATER }, "accept", NOW);
    assert.equal(!n.ok && n.code, "NO_PRICE", String(pricedAmount));
  }
  assert.ok(checkClientDecision({ status: "PRICED", pricedAmount: 150_000, validUntil: null }, "accept", NOW).ok, "sans date limite");
  assert.equal(isQuoteExpired(NOW, NOW), true, "la date limite elle-même est dépassée");
});

test("boutons : Accepter/Refuser en PRICED, Payer en ACCEPTED, jamais si expiré ou sans prix", () => {
  assert.ok(showDecisionButtons("PRICED", 150_000, LATER, NOW));
  assert.equal(showDecisionButtons("PRICED", null, LATER, NOW), false);
  assert.equal(showDecisionButtons("PRICED", 150_000, BEFORE, NOW), false);
  assert.equal(showDecisionButtons("ACCEPTED", 150_000, LATER, NOW), false);
  assert.ok(showQuotePayButton("ACCEPTED", 150_000, LATER, NOW));
  for (const s of ["REQUESTED", "PRICED", "PAID", "REJECTED"] as const) assert.equal(showQuotePayButton(s, 150_000, LATER, NOW), false, s);
  assert.equal(showQuotePayButton("ACCEPTED", 150_000, BEFORE, NOW), false);
});

test("motif de refus enregistré : préfixé « Refusé par le client »", () => {
  assert.equal(clientRejectionReason(undefined), "Refusé par le client");
  assert.equal(clientRejectionReason("trop cher"), "Refusé par le client : trop cher");
});

test("emails : le motif saisi va à l'entreprise, jamais au client ; montant en FCFA", () => {
  const info = { reference: "DV-2026-0007", contactName: "Awa", serviceName: "Distribution de flyers", amount: 150_000, reason: "Budget dépassé http://spam" };
  const clientReject = clientQuoteDecisionEmail("reject", info);
  assert.ok(!clientReject.body.includes("spam"), "pas de texte libre vers le client");
  assert.match(clientReject.subject, /DV-2026-0007/);
  const clientAccept = clientQuoteDecisionEmail("accept", info);
  assert.match(clientAccept.body, /150\s000\sFCFA/);
  assert.match(clientAccept.body, /payer|régler/);
  const company = companyQuoteDecisionEmail("reject", info, "https://exemple.ci");
  assert.match(company.body, /Budget dépassé/);
  assert.match(company.body, /https:\/\/exemple\.ci\/admin\/devis\/DV-2026-0007/);
  assert.match(companyQuoteDecisionEmail("accept", info).subject, /accepté/);
});
