// Résumé « Voici votre demande » et lien WhatsApp. Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { whatsappHref } from "@/content/contact";
import { buildQuoteSummary, WHATSAPP_URL_MAX, type QuoteSummaryInput } from "@/lib/quotes/summary";
import { clientQuoteEmail, companyQuoteEmail } from "@/lib/quotes/emails";

const base = (): QuoteSummaryInput => ({
  serviceSlug: "distribution-flyers",
  quantity: 5000,
  quantityUnit: "flyers",
  durationValue: 2,
  durationUnit: "DAY",
  agentsCount: 4,
  zones: [{ commune: "cocody", quartiers: ["Riviera", "Angré"] }, { commune: "port-bouet", quartiers: [] }],
  otherLocation: undefined,
  desiredDate: "2026-12-15",
  message: "Lancement d'un restaurant.",
  name: "Awa Koné",
  company: "Maquis Chez Awa",
  phone: "+2250712345678",
  email: "awa@example.com",
});

test("le résumé reprend la demande et la référence", () => {
  const s = buildQuoteSummary(base(), "DV-2026-0001");
  const get = (label: string) => s.lines.find((l) => l.label === label)?.value;
  assert.equal(get("Référence"), "DV-2026-0001");
  assert.equal(get("Prestation"), "Distribution de flyers et prospectus");
  assert.equal(get("Zones"), "Cocody (Riviera, Angré), Port-Bouët");
  assert.equal(get("Durée"), "2 jours");
  assert.equal(get("Téléphone"), "+225 07 12 34 56 78");
  assert.match(get("Date souhaitée") ?? "", /15 décembre 2026/);
  assert.match(s.whatsappText, /réf\. DV-2026-0001/);
  assert.ok(s.whatsappHref.startsWith("https://wa.me/2250767819925?text="));
});

test("aucun montant dans le résumé, le texte WhatsApp ni les emails, même si un prix est injecté", () => {
  const injected = { ...base(), price: 75000, pricedAmount: 75000, depositAmount: 20000 } as QuoteSummaryInput;
  const s = buildQuoteSummary(injected, "DV-2026-0002");
  const all = [
    s.text,
    s.whatsappText,
    ...s.lines.map((l) => l.label + l.value),
    clientQuoteEmail(injected, "DV-2026-0002").body,
    companyQuoteEmail(injected, "DV-2026-0002").body,
  ].join("\n");
  assert.doesNotMatch(all, /FCFA|XOF|75[\s  ]?000|20[\s  ]?000|prix\s*:/i);
});

test("sans référence : texte d'introduction générique", () => {
  const s = buildQuoteSummary({ ...base(), serviceSlug: undefined });
  assert.equal(s.reference, null);
  assert.ok(!s.lines.some((l) => l.label === "Référence"));
  assert.equal(s.lines.find((l) => l.label === "Prestation")?.value, "À définir avec vous");
  assert.match(s.whatsappText, /^Bonjour, je souhaite un devis\./);
});

test("message très long : le lien WhatsApp reste court, les coordonnées restent entières", () => {
  const long = { ...base(), message: "Énorme campagne à prévoir ✨ ".repeat(300) };
  const s = buildQuoteSummary(long, "DV-2026-0003");
  assert.ok(s.whatsappHref.length <= WHATSAPP_URL_MAX, `lien de ${s.whatsappHref.length} caractères`);
  assert.equal(s.whatsappHref, whatsappHref(s.whatsappText));
  assert.match(s.whatsappText, /…/);
  assert.match(s.whatsappText, /awa@example\.com/);
  assert.match(s.whatsappText, /\+225 07 12 34 56 78/);
  assert.match(s.whatsappText, /DV-2026-0003/);
  // Le texte complet (emails) n'est pas tronqué
  assert.ok(s.text.length > 5000);
  // Pas de caractère coupé en deux (le lien doit rester décodable)
  assert.doesNotThrow(() => decodeURIComponent(s.whatsappHref.split("?text=")[1] ?? ""));
});

test("texte court : rien n'est tronqué", () => {
  const s = buildQuoteSummary(base(), "DV-2026-0004");
  assert.doesNotMatch(s.whatsappText, /…/);
  assert.match(s.whatsappText, /Lancement d'un restaurant\./);
});
