// Suivi sans compte (lot F) : jeton secret, empreinte, format, masquage du téléphone. Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { maskPhoneCI } from "@/lib/format";
import { clientQuoteEmail } from "@/lib/quotes/emails";
import {
  GUEST_TRACKING_BASE,
  generateGuestToken,
  guestTrackingPath,
  hashGuestToken,
  isGuestTokenFormat,
} from "@/lib/quotes/guest-token";

test("jeton : 32 octets en base64url (43 caractères), deux jetons toujours différents", () => {
  const a = generateGuestToken();
  const b = generateGuestToken();
  assert.match(a, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(Buffer.from(a, "base64url").length, 32);
  assert.notEqual(a, b);
  const many = new Set(Array.from({ length: 1000 }, generateGuestToken));
  assert.equal(many.size, 1000);
});

test("empreinte : SHA-256 hex stable, différente du jeton, différente d'un jeton à l'autre", () => {
  const t = generateGuestToken();
  const h = hashGuestToken(t);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(h, hashGuestToken(t));
  assert.equal(h, createHash("sha256").update(t).digest("hex"));
  assert.ok(!h.includes(t));
  assert.notEqual(h, hashGuestToken(generateGuestToken()));
});

test("format du jeton : seuls 43 caractères base64url sont acceptés", () => {
  assert.ok(isGuestTokenFormat(generateGuestToken()));
  assert.ok(isGuestTokenFormat("A".repeat(43)));
  for (const bad of ["", "abc", "A".repeat(42), "A".repeat(44), `${"A".repeat(42)}=`, `${"A".repeat(42)}+`, `${"A".repeat(42)}/`, `${"A".repeat(42)}.`, `${"A".repeat(42)} `, "../".repeat(15), "a".repeat(64)]) {
    assert.equal(isGuestTokenFormat(bad), false, JSON.stringify(bad));
  }
  assert.equal(isGuestTokenFormat(undefined), false);
  assert.equal(isGuestTokenFormat(123), false);
  assert.equal(isGuestTokenFormat(["A".repeat(43)]), false);
});

test("chemin de suivi : /pub/devis/suivi/<jeton>", () => {
  const t = generateGuestToken();
  assert.equal(guestTrackingPath(t), `${GUEST_TRACKING_BASE}/${t}`);
  assert.equal(GUEST_TRACKING_BASE, "/pub/devis/suivi");
});

test("téléphone masqué : seuls les 2 premiers et 2 derniers chiffres restent", () => {
  assert.equal(maskPhoneCI("+2250712345625"), "+225 07 ** ** ** 25");
  assert.equal(maskPhoneCI("07 12 34 56 25"), "+225 07 ** ** ** 25");
  const masked = maskPhoneCI("+2250512345678");
  for (const hidden of ["12", "34", "56"]) assert.ok(!masked.includes(hidden), masked);
  assert.equal(maskPhoneCI("n'importe quoi 123"), "Numéro masqué");
});

const data = {
  serviceSlug: "flyers",
  zones: [],
  message: "Test",
  name: "Awa",
  phone: "+2250712345678",
  email: "awa@exemple.ci",
} as unknown as Parameters<typeof clientQuoteEmail>[0];

test("email client : le lien de suivi n'apparaît que s'il est fourni (texte enregistré sans lien)", () => {
  const stored = clientQuoteEmail(data, "DV-2026-0001");
  assert.ok(!stored.body.includes(GUEST_TRACKING_BASE));
  const url = `https://exemple.ci${guestTrackingPath(generateGuestToken())}`;
  const sent = clientQuoteEmail(data, "DV-2026-0001", url);
  assert.ok(sent.body.includes(url));
  assert.equal(sent.subject, stored.subject);
});
