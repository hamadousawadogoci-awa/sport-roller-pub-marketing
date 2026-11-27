// Accusé de réception client : aucun texte libre (lot H). Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { clientQuoteEmail, companyQuoteEmail } from "@/lib/quotes/emails";
import type { QuoteSummaryInput } from "@/lib/quotes/summary";

const SPAM = "Gagnez 1 million ici http://arnaque.example";
const data = (over: Partial<QuoteSummaryInput> = {}): QuoteSummaryInput => ({
  serviceSlug: "distribution-flyers",
  quantity: 5000,
  quantityUnit: "flyers",
  durationValue: undefined,
  durationUnit: undefined,
  agentsCount: undefined,
  zones: [{ commune: "cocody", quartiers: ["Riviera"] }],
  otherLocation: `Lieu ${SPAM}`,
  desiredDate: "2026-12-15",
  message: `Message ${SPAM}`,
  name: "Awa Koné",
  company: `Société ${SPAM}`,
  phone: "+2250712345678",
  email: "awa@example.com",
  ...over,
});

test("email client : ni message, ni entreprise, ni autre lieu ; seulement référence, prestation, communes, date", () => {
  const { subject, body } = clientQuoteEmail(data(), "DV-2026-0001");
  const all = subject + "\n" + body;
  assert.ok(!all.includes(SPAM));
  assert.ok(!all.includes("arnaque"));
  assert.ok(!all.includes("Société"));
  assert.ok(!all.includes("5 000") && !all.includes("5000"), "la quantité n'est pas reprise");
  assert.match(body, /^Bonjour Awa Koné,/);
  assert.match(body, /Référence : DV-2026-0001/);
  assert.match(body, /Prestation : Distribution de flyers et prospectus/);
  assert.match(body, /Communes : Cocody \(Riviera\)/);
  assert.match(body, /Date souhaitée : .*15 décembre 2026/);
  assert.match(body, /Les détails de votre demande sont visibles/);
});

test("email client : sans commune, le texte « autre lieu » n'est pas recopié", () => {
  const { body } = clientQuoteEmail(data({ zones: [] }), "DV-2026-0002");
  assert.ok(!body.includes(SPAM));
  assert.match(body, /Communes : lieu précisé dans votre demande/);
});

test("email client : nom sur plusieurs lignes → « Bonjour » seul", () => {
  const { body } = clientQuoteEmail(data({ name: "Awa\nCliquez ici http://arnaque.example" }), "DV-2026-0003");
  assert.match(body, /^Bonjour,\n/);
  assert.ok(!body.includes("arnaque"));
});

test("email client : phrase adaptée (lien de suivi, espace client, ni l'un ni l'autre)", () => {
  assert.match(clientQuoteEmail(data(), "DV-2026-0004", "https://exemple.ci/pub/devis/suivi/x").body, /via votre lien de suivi/);
  assert.match(clientQuoteEmail(data(), "DV-2026-0004", undefined, { hasAccount: true }).body, /dans votre espace client, rubrique/);
  assert.match(clientQuoteEmail(data(), "DV-2026-0004").body, /si vous créez un compte avec cette adresse email/);
});

test("email entreprise : garde le détail complet (message, entreprise, autre lieu)", () => {
  const { body } = companyQuoteEmail(data(), "DV-2026-0005");
  assert.ok(body.includes(`Message ${SPAM}`));
  assert.ok(body.includes(`Société ${SPAM}`));
  assert.ok(body.includes(`Lieu ${SPAM}`));
});
