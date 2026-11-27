// Suivi des devis : affichage du prix selon le statut, frise, brief, liens WhatsApp. Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { quoteStatuses } from "@/lib/quotes/status";
import { adminWhatsappHref, buildBriefLines, buildTimeline, priceFallbackText, statusBadgeClasses, visiblePrice } from "@/lib/quotes/tracking";

test("prix jamais visible en REQUESTED / REJECTED, même avec une valeur en base", () => {
  assert.equal(visiblePrice("REQUESTED", 25000), null);
  assert.equal(visiblePrice("REJECTED", 25000), null);
});

test("prix visible à partir de PRICED, seulement s'il existe", () => {
  for (const s of ["PRICED", "ACCEPTED", "PAID"] as const) assert.equal(visiblePrice(s, 25000), 25000);
  assert.equal(visiblePrice("PRICED", null), null);
  assert.equal(visiblePrice("PRICED", 0), null);
  assert.equal(visiblePrice("PRICED", 12.5), null);
});

test("texte de remplacement sans délai inventé", () => {
  assert.equal(priceFallbackText("REQUESTED"), "Prix en cours d'étude");
  assert.ok(!/\d/.test(priceFallbackText("PRICED")));
});

test("chaque statut a une pastille", () => {
  for (const s of quoteStatuses) assert.ok(statusBadgeClasses[s].badge && statusBadgeClasses[s].dot);
});

const base = { createdAt: new Date("2026-11-20T10:00:00Z") };

test("frise : demande reçue en cours", () => {
  const t = buildTimeline({ ...base, status: "REQUESTED" });
  assert.deepEqual(t.map((s) => s.state), ["current", "todo", "todo", "todo"]);
  assert.deepEqual(t.map((s) => s.label), ["Demande reçue", "Prix proposé", "Accepté", "Payé"]);
});

test("frise : accepté et payé", () => {
  assert.deepEqual(buildTimeline({ ...base, status: "ACCEPTED" }).map((s) => s.state), ["done", "done", "current", "todo"]);
  assert.deepEqual(buildTimeline({ ...base, status: "PAID" }).map((s) => s.state), ["done", "done", "done", "done"]);
});

test("frise : refusé avec motif, et étape prix seulement si chiffré avant", () => {
  const t = buildTimeline({ ...base, status: "REJECTED", rejectionReason: " Hors zone " });
  assert.deepEqual(t.map((s) => s.label), ["Demande reçue", "Refusé"]);
  assert.equal(t[1]?.reason, "Hors zone");
  const t2 = buildTimeline({ ...base, status: "REJECTED", pricedAt: new Date() });
  assert.deepEqual(t2.map((s) => s.label), ["Demande reçue", "Prix proposé", "Refusé"]);
  assert.equal(t2[2]?.reason, undefined);
});

test("brief : quantité, durée, agents, zones + quartiers, date, message", () => {
  const lines = buildBriefLines({
    quantity: 5000,
    quantityUnit: "flyers",
    durationValue: 2,
    durationUnit: "DAY",
    agentsCount: 3,
    otherLocation: "Grand-Bassam",
    desiredDate: new Date("2026-12-05T00:00:00Z"),
    message: "Lancement boutique",
    zones: [{ slug: "cocody", quartiers: ["Angré"] }],
  });
  const map = Object.fromEntries(lines.map((l) => [l.label, l.value]));
  assert.match(map["Quantité"] ?? "", /^5.000 flyers$/);
  assert.equal(map["Durée"], "2 jours");
  assert.equal(map["Nombre d'agents"], "3");
  assert.equal(map["Zones"], "Cocody (Angré)");
  assert.equal(map["Autre lieu"], "Grand-Bassam");
  assert.ok(map["Date souhaitée"]?.includes("2026"));
  assert.equal(map["Message"], "Lancement boutique");
  assert.ok(!("Nom" in map) && !("Téléphone" in map) && !("Email" in map));
});

test("WhatsApp admin : numéro ivoirien valide seulement, référence dans le texte", () => {
  const href = adminWhatsappHref("+2250712345678", "DV-2026-0001");
  assert.ok(href?.startsWith("https://wa.me/2250712345678?text="));
  assert.ok(decodeURIComponent(href ?? "").includes("DV-2026-0001"));
  assert.equal(adminWhatsappHref("0712345678", "X"), null);
});
