// Format des références de devis dans l'URL (lot H). Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { isQuoteReference, parseQuoteReferenceParam } from "@/lib/quotes/reference";

test("référence : DV-AAAA-NNNN accepté (4 chiffres ou plus)", () => {
  for (const ref of ["DV-2026-0001", "DV-2027-12345"]) {
    assert.equal(isQuoteReference(ref), true, ref);
    assert.equal(parseQuoteReferenceParam(ref), ref);
  }
  assert.equal(parseQuoteReferenceParam("DV%2D2026%2D0001"), "DV-2026-0001");
});

test("référence : formats invalides refusés sans lever d'erreur", () => {
  for (const raw of [
    "",
    "%E0",
    "%",
    "DV-2026-0001/../x",
    "DV-2026-0001%2F..%2Fx",
    "DV-2026-001",
    "dv-2026-0001",
    "DV-26-0001",
    " DV-2026-0001",
    "DV-2026-0001\n",
    "TEST-E-1",
    "DV-2026-" + "1".repeat(200),
  ]) {
    assert.doesNotThrow(() => parseQuoteReferenceParam(raw));
    assert.equal(parseQuoteReferenceParam(raw), null, JSON.stringify(raw));
  }
  assert.equal(parseQuoteReferenceParam(undefined), null);
  assert.equal(isQuoteReference(42), false);
});
