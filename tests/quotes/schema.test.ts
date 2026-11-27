// Règles métier du formulaire de devis (Zod, côté serveur). Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { quoteRequestSchema, UNKNOWN_SERVICE } from "@/lib/validation";
import { abidjanDay, addYearsToIsoDay } from "@/lib/dates";

const valid = () => ({
  source: "SERVICE_PAGE",
  serviceSlug: "distribution-flyers",
  quantity: "5000",
  quantityUnit: "flyers",
  durationValue: 2,
  durationUnit: "DAY",
  agentsCount: 4,
  zones: [{ commune: "cocody", quartiers: ["Riviera", "Angré"] }, { commune: "plateau", quartiers: [] }],
  desiredDate: addYearsToIsoDay(abidjanDay(), 1),
  message: "Lancement d'un restaurant.",
  name: "  Awa Koné ",
  company: "Maquis Chez Awa",
  phone: "07 12 34 56 78",
  email: "  Awa.Kone@Example.COM ",
  consentContact: true,
  website: "",
  startedAt: Date.now() - 10_000,
});

function errorsOf(input: unknown) {
  const r = quoteRequestSchema.safeParse(input);
  assert.equal(r.success, false, "la validation aurait dû échouer");
  return r.error!.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
}

test("une demande complète est acceptée et normalisée", () => {
  const r = quoteRequestSchema.safeParse(valid());
  assert.ok(r.success, JSON.stringify(r.error?.issues));
  assert.equal(r.data.phone, "+2250712345678");
  assert.equal(r.data.email, "awa.kone@example.com");
  assert.equal(r.data.name, "Awa Koné");
  assert.equal(r.data.quantity, 5000);
});

test("un prix ou un montant envoyé par le navigateur est ignoré", () => {
  const r = quoteRequestSchema.safeParse({ ...valid(), price: 1000, pricedAmount: 1, depositAmount: 1, amount: 5, status: "PAID" });
  assert.ok(r.success);
  for (const key of ["price", "pricedAmount", "depositAmount", "amount", "status"]) {
    assert.equal(key in r.data, false, `${key} ne doit pas passer`);
  }
});

test("téléphone non ivoirien refusé (message en français)", () => {
  for (const phone of ["0712345", "+33 6 12 34 56 78", "abc", ""]) {
    const errs = errorsOf({ ...valid(), phone });
    assert.ok(errs.some((e) => e.path === "phone" && /ivoirien/.test(e.message)), phone);
  }
});

test("téléphone accepté sous plusieurs formes", () => {
  for (const phone of ["+225 07 12 34 56 78", "00225-0712345678", "0712345678"]) {
    const r = quoteRequestSchema.safeParse({ ...valid(), phone });
    assert.ok(r.success, phone);
    assert.equal(r.data.phone, "+2250712345678");
  }
});

test("date passée, date impossible et date à plus de 2 ans refusées", () => {
  assert.ok(errorsOf({ ...valid(), desiredDate: "2020-01-01" }).some((e) => e.path === "desiredDate" && /passé/.test(e.message)));
  assert.ok(errorsOf({ ...valid(), desiredDate: "2027-02-30" }).some((e) => e.path === "desiredDate"));
  assert.ok(errorsOf({ ...valid(), desiredDate: "01/12/2026" }).some((e) => e.path === "desiredDate"));
  const tooFar = addYearsToIsoDay(abidjanDay(), 3);
  assert.ok(errorsOf({ ...valid(), desiredDate: tooFar }).some((e) => e.path === "desiredDate"));
});

test("aujourd'hui (heure d'Abidjan) est accepté, date facultative", () => {
  assert.ok(quoteRequestSchema.safeParse({ ...valid(), desiredDate: abidjanDay() }).success);
  assert.ok(quoteRequestSchema.safeParse({ ...valid(), desiredDate: "" }).success);
});

test("quartier qui n'appartient pas à la commune refusé", () => {
  const errs = errorsOf({ ...valid(), zones: [{ commune: "yopougon", quartiers: ["Riviera"] }] });
  assert.ok(errs.some((e) => e.path === "zones.0.quartiers.0"));
  assert.ok(errorsOf({ ...valid(), zones: [{ commune: "paris", quartiers: [] }] }).some((e) => e.path === "zones.0.commune"));
});

test("commune en double refusée", () => {
  const zones = [{ commune: "abobo" }, { commune: "abobo" }];
  assert.ok(errorsOf({ ...valid(), zones }).some((e) => e.path === "zones.1.commune"));
});

test("au moins une commune ou un autre lieu", () => {
  assert.ok(errorsOf({ ...valid(), zones: [], otherLocation: "" }).some((e) => e.path === "zones"));
  assert.ok(quoteRequestSchema.safeParse({ ...valid(), zones: [], otherLocation: "Bouaké, centre-ville" }).success);
});

test("piège à robots (website) rempli refusé", () => {
  assert.ok(errorsOf({ ...valid(), website: "http://spam.example" }).some((e) => e.path === "website"));
});

test("consentement obligatoire", () => {
  for (const consentContact of [false, undefined, "non"]) {
    assert.ok(errorsOf({ ...valid(), consentContact }).some((e) => e.path === "consentContact"));
  }
});

test("email obligatoire et valide", () => {
  assert.ok(errorsOf({ ...valid(), email: "" }).some((e) => e.path === "email"));
  assert.ok(errorsOf({ ...valid(), email: "pas-un-email" }).some((e) => e.path === "email"));
});

test("bornes des quantités (cohérentes avec les CHECK de la base)", () => {
  assert.ok(errorsOf({ ...valid(), quantity: 0 }).some((e) => e.path === "quantity"));
  assert.ok(errorsOf({ ...valid(), quantity: 12.5 }).some((e) => e.path === "quantity"));
  assert.ok(errorsOf({ ...valid(), agentsCount: 1001 }).some((e) => e.path === "agentsCount"));
  assert.ok(errorsOf({ ...valid(), durationValue: -1 }).some((e) => e.path === "durationValue"));
  assert.ok(errorsOf({ ...valid(), durationUnit: "YEAR" }).some((e) => e.path === "durationUnit"));
  assert.ok(errorsOf({ ...valid(), quantityUnit: undefined }).some((e) => e.path === "quantityUnit"));
});

test("prestation obligatoire depuis une fiche, facultative en demande libre", () => {
  assert.ok(errorsOf({ ...valid(), serviceSlug: undefined }).some((e) => e.path === "serviceSlug"));
  assert.ok(errorsOf({ ...valid(), serviceSlug: "inconnue" }).some((e) => e.path === "serviceSlug"));
  const free = quoteRequestSchema.safeParse({ ...valid(), source: "FREE_FORM", serviceSlug: UNKNOWN_SERVICE });
  assert.ok(free.success);
  assert.equal(free.data.serviceSlug, undefined);
  // Demande libre : un message est nécessaire
  assert.ok(errorsOf({ ...valid(), source: "FREE_FORM", message: "" }).some((e) => e.path === "message"));
});

test("message trop long refusé", () => {
  assert.ok(errorsOf({ ...valid(), message: "a".repeat(1501) }).some((e) => e.path === "message"));
});

test("nom, entreprise et autre lieu : retours à la ligne et caractères de contrôle refusés (lot H)", () => {
  for (const [field, value] of [
    ["name", "Awa\nKoné"],
    ["name", "Awa\rKoné"],
    ["name", "Awa\u0000Koné"],
    ["company", "Maquis\nCliquez ici"],
    ["company", "Maquis\u007F"],
    ["otherLocation", "Bouaké\r\nhttp://x"],
    ["otherLocation", "Bouaké\tcentre"],
  ] as const) {
    const errs = errorsOf({ ...valid(), [field]: value });
    assert.ok(errs.some((e) => e.path === field && /une seule ligne/.test(e.message)), `${field}=${JSON.stringify(value)}`);
  }
});

test("message libre : retours à la ligne et tabulations permis, autres caractères de contrôle refusés (lot H)", () => {
  const ok = quoteRequestSchema.safeParse({ ...valid(), message: "Ligne 1\nLigne 2\r\n\tLigne 3" });
  assert.ok(ok.success, JSON.stringify(ok.error?.issues));
  for (const message of ["Bonjour\u0000 à vous", "Bonjour\u001B[31m à vous", "Bonjour\u007F à vous", "Bonjour\u000B à vous"]) {
    const errs = errorsOf({ ...valid(), message });
    assert.ok(errs.some((e) => e.path === "message" && /caractères non autorisés/.test(e.message)), JSON.stringify(message));
  }
});
