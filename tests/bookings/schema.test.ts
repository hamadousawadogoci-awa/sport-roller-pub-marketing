// Règles métier du formulaire de réservation (Zod, côté serveur). Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookingRequestSchema } from "@/lib/validation";
import { abidjanDay, addYearsToIsoDay } from "@/lib/dates";
import { ageMinimumCours } from "@/content/cours";

const base = (kind: string, extra: Record<string, unknown> = {}) => ({
  kind,
  participantName: " Yao Junior ",
  participantAge: "9",
  contactName: "Awa Koné",
  contactPhone: "07 12 34 56 78",
  contactEmail: "  Awa.Kone@Example.COM ",
  consentContact: true,
  website: "",
  startedAt: Date.now() - 10_000,
  ...extra,
});

function errors(input: unknown): Record<string, string> {
  const r = bookingRequestSchema.safeParse(input);
  assert.equal(r.success, false, "la validation aurait dû échouer");
  const out: Record<string, string> = {};
  for (const i of r.error!.issues) out[i.path.join(".")] ??= i.message;
  return out;
}

test("cours en groupe valide : créneau obligatoire ; commune, adresse et date envoyées sont ignorées", () => {
  const r = bookingRequestSchema.parse(
    base("collectif", { sessionId: "cmabc1234567890xyz", zoneSlug: "plateau", address: "Rue 12, Plateau", preferredDate: "2027-01-01" }),
  );
  assert.equal(r.sessionId, "cmabc1234567890xyz");
  assert.equal(r.zoneSlug, undefined);
  assert.equal(r.address, undefined);
  assert.equal(r.preferredDate, undefined);
  assert.equal(r.participantAge, 9);
  assert.equal(r.participantName, "Yao Junior");
  assert.equal(r.contactPhone, "+2250712345678");
  assert.equal(r.contactEmail, "awa.kone@example.com");
});

test("cours en groupe sans créneau → erreur sur sessionId", () => {
  assert.ok(errors(base("collectif")).sessionId);
});

test("créneau interdit hors cours en groupe", () => {
  assert.match(errors(base("individuel", { sessionId: "cmabc1234567890xyz", zoneSlug: "cocody" })).sessionId ?? "", /cours en groupe/);
});

test("règle n° 7 : cours à domicile sans adresse refusé ; commune obligatoire hors groupe", () => {
  assert.match(errors(base("domicile", { zoneSlug: "cocody" })).address ?? "", /obligatoire/);
  assert.ok(errors(base("individuel")).zoneSlug);
  assert.ok(errors(base("perfectionnement")).zoneSlug);
  const ok = bookingRequestSchema.parse(base("domicile", { zoneSlug: "cocody", address: "Riviera 3, près de la pharmacie" }));
  assert.equal(ok.address, "Riviera 3, près de la pharmacie");
});

test("âge : entier entre l'âge minimum des cours et 99", () => {
  assert.ok(errors(base("individuel", { zoneSlug: "cocody", participantAge: ageMinimumCours - 1 })).participantAge);
  assert.ok(errors(base("individuel", { zoneSlug: "cocody", participantAge: 100 })).participantAge);
  assert.ok(errors(base("individuel", { zoneSlug: "cocody", participantAge: "7.5" })).participantAge);
  assert.ok(errors(base("individuel", { zoneSlug: "cocody", participantAge: "" })).participantAge);
});

test("consentement, email et téléphone obligatoires", () => {
  const e = errors(base("individuel", { zoneSlug: "cocody", consentContact: false, contactEmail: "", contactPhone: "123" }));
  assert.ok(e.consentContact);
  assert.ok(e.contactEmail);
  assert.ok(e.contactPhone);
});

test("piège à robots rempli → refusé", () => {
  assert.ok(errors(base("individuel", { zoneSlug: "cocody", website: "http://spam" })).website);
});

test("date souhaitée : pas dans le passé, au plus 12 mois", () => {
  assert.ok(errors(base("individuel", { zoneSlug: "cocody", preferredDate: "2020-01-01" })).preferredDate);
  assert.ok(errors(base("individuel", { zoneSlug: "cocody", preferredDate: addYearsToIsoDay(abidjanDay(), 2) })).preferredDate);
  assert.equal(bookingRequestSchema.parse(base("individuel", { zoneSlug: "cocody", preferredDate: abidjanDay() })).preferredDate, abidjanDay());
});

test("nom sur une seule ligne ; formule inconnue refusée", () => {
  assert.ok(errors(base("individuel", { zoneSlug: "cocody", participantName: "Yao\nFaux lien" })).participantName);
  assert.ok(errors(base("stage-vip", { zoneSlug: "cocody" })).kind);
});

test("prix, statut et profil injectés sont ignorés (retirés par le schéma)", () => {
  const r = bookingRequestSchema.parse(
    base("individuel", { zoneSlug: "cocody", price: 1, totalAmount: 1, status: "CONFIRMED", profileId: "x", holdExpiresAt: "2099-01-01" }),
  ) as Record<string, unknown>;
  for (const k of ["price", "totalAmount", "status", "profileId", "holdExpiresAt"]) assert.equal(k in r, false, k);
});
