// IP du client et sel obligatoire en production (lot H). Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIpFromHeaders, isIpSaltMissingInProduction } from "@/lib/quotes/request-guards";

const h = (values: Record<string, string>) => new Headers(values);

test("IP : x-vercel-forwarded-for passe avant x-real-ip et x-forwarded-for", () => {
  const all = { "x-vercel-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2", "x-forwarded-for": "6.6.6.6, 3.3.3.3" };
  assert.equal(clientIpFromHeaders(h(all)), "1.1.1.1");
  assert.equal(clientIpFromHeaders(h({ "x-real-ip": "2.2.2.2", "x-forwarded-for": "6.6.6.6, 3.3.3.3" })), "2.2.2.2");
  assert.equal(clientIpFromHeaders(h({ "x-forwarded-for": " 6.6.6.6 , 3.3.3.3" })), "6.6.6.6");
});

test("IP : en-tête vide ignoré, aucune IP → null, valeur tronquée à 64 caractères", () => {
  assert.equal(clientIpFromHeaders(h({ "x-vercel-forwarded-for": " ", "x-real-ip": "2.2.2.2" })), "2.2.2.2");
  assert.equal(clientIpFromHeaders(h({})), null);
  assert.equal(clientIpFromHeaders(h({ "x-real-ip": "a".repeat(100) }))?.length, 64);
});

test("sel des IP : bloquant seulement en production quand il est vide", () => {
  assert.equal(isIpSaltMissingInProduction({ NODE_ENV: "production", QUOTE_IP_SALT: "" }), true);
  assert.equal(isIpSaltMissingInProduction({ NODE_ENV: "production", QUOTE_IP_SALT: "   " }), true);
  assert.equal(isIpSaltMissingInProduction({ NODE_ENV: "production" }), true);
  assert.equal(isIpSaltMissingInProduction({ NODE_ENV: "production", QUOTE_IP_SALT: "abc123" }), false);
  assert.equal(isIpSaltMissingInProduction({ NODE_ENV: "development", QUOTE_IP_SALT: "" }), false);
  assert.equal(isIpSaltMissingInProduction({ NODE_ENV: "test" }), false);
});
