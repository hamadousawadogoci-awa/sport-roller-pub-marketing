// Résumé, lien WhatsApp et emails des réservations. Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBookingSummary, type BookingSummaryInput } from "@/lib/bookings/summary";
import { clientBookingEmail, companyBookingEmail, clientBookingConfirmedEmail } from "@/lib/bookings/emails";
import { WHATSAPP_URL_MAX } from "@/lib/quotes/summary";

const domicile = (): BookingSummaryInput => ({
  kind: "domicile",
  participantName: "Yao Junior",
  participantAge: 9,
  contactName: "Awa Koné",
  contactPhone: "+2250712345678",
  contactEmail: "awa@example.com",
  zoneSlug: "cocody",
  address: "Riviera 3, près de la pharmacie",
  preferredDate: "2026-12-15",
  notes: "Plutôt le samedi matin.",
});

const session = {
  startsAt: new Date("2026-12-05T09:00:00Z"),
  endsAt: new Date("2026-12-05T11:00:00Z"),
  zoneName: "Cocody",
  location: "Campus de Cocody",
  levelName: "Débutant",
};

test("résumé d'un cours à domicile : formule, commune, adresse, élève, lien WhatsApp de l'entreprise", () => {
  const s = buildBookingSummary(domicile(), "RS-2026-0001", { zoneName: "Cocody" });
  const get = (label: string) => s.lines.find((l) => l.label === label)?.value;
  assert.equal(get("Formule"), "Cours à domicile");
  assert.equal(get("Commune"), "Cocody");
  assert.equal(get("Adresse"), "Riviera 3, près de la pharmacie");
  assert.equal(get("Élève"), "Yao Junior (9 ans)");
  assert.equal(get("Téléphone"), "+225 07 12 34 56 78");
  assert.match(get("Date souhaitée") ?? "", /15 décembre 2026/);
  assert.match(s.whatsappText, /réf\. RS-2026-0001/);
  assert.ok(s.whatsappHref.startsWith("https://wa.me/2250767819925?text="));
});

test("résumé d'un cours en groupe : créneau à l'heure d'Abidjan, lieu, place réservée jusqu'au…", () => {
  const data = { ...domicile(), kind: "collectif" as const, zoneSlug: undefined, address: undefined, preferredDate: undefined };
  const s = buildBookingSummary(data, "RS-2026-0002", { session, holdExpiresAt: new Date("2026-12-02T09:00:00Z") });
  const get = (label: string) => s.lines.find((l) => l.label === label)?.value;
  assert.match(get("Créneau") ?? "", /5 déc.*09:00 – 11:00/);
  assert.equal(get("Lieu"), "Campus de Cocody, Cocody");
  assert.equal(get("Niveau"), "Débutant");
  assert.ok(get("Place réservée jusqu'au"));
  assert.equal(get("Adresse"), undefined);
});

test("aucun montant nulle part, même si un prix est injecté", () => {
  const injected = { ...domicile(), price: 10000, totalAmount: 10000 } as BookingSummaryInput;
  const s = buildBookingSummary(injected, "RS-2026-0003");
  const texts = [s.text, s.whatsappText, companyBookingEmail(injected, "RS-2026-0003").body, clientBookingEmail(injected, "RS-2026-0003").body];
  for (const t of texts) {
    assert.doesNotMatch(t, /FCFA|10 ?000/);
  }
});

test("accusé client sans texte libre (message, adresse) ; notification entreprise complète", () => {
  const client = clientBookingEmail(domicile(), "RS-2026-0004", { zoneName: "Cocody" }).body;
  assert.doesNotMatch(client, /samedi matin|pharmacie/);
  assert.match(client, /RS-2026-0004/);
  const company = companyBookingEmail(domicile(), "RS-2026-0004", { zoneName: "Cocody" }).body;
  assert.match(company, /samedi matin/);
  assert.match(company, /pharmacie/);
  const confirmed = clientBookingConfirmedEmail({ reference: "RS-2026-0004", contactName: "Awa", courseName: "Cours en groupe", session });
  assert.match(confirmed.subject, /confirmée/);
});

test("message très long : le lien WhatsApp reste sous la limite, coordonnées intactes", () => {
  const s = buildBookingSummary({ ...domicile(), notes: "x".repeat(5000) }, "RS-2026-0005");
  assert.ok(s.whatsappHref.length <= WHATSAPP_URL_MAX);
  assert.match(s.whatsappText, /awa@example\.com/);
});
