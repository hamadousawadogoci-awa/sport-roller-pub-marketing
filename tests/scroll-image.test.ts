// Lecteur « défilement → image » : calcul pur (src/lib/scroll-image.ts). Lancement : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { clamp01, clampShift, DEFAULT_MOTION, frameAt, isMotionSafe, maxShiftPercent } from "@/lib/scroll-image";

test("la progression est bornée entre 0 et 1, même avec une valeur absurde", () => {
  assert.equal(clamp01(-3), 0);
  assert.equal(clamp01(7), 1);
  assert.equal(clamp01(Number.NaN), 0);
  assert.equal(clamp01(0.4), 0.4);
});

test("début = image fixe, fin = valeurs d'arrivée", () => {
  const start = frameAt(0);
  assert.equal(start.scale, DEFAULT_MOTION.scaleFrom);
  assert.equal(start.shift, 0);
  const end = frameAt(1);
  assert.equal(end.scale, DEFAULT_MOTION.scaleTo);
  assert.equal(end.shift, DEFAULT_MOTION.shiftTo);
});

test("hors de 0–1, l'image reste dans ses bornes", () => {
  assert.deepEqual(frameAt(-5), frameAt(0));
  assert.deepEqual(frameAt(5), frameAt(1));
});

test("le décalage ne dépasse jamais la marge de l'échelle (pas de bord vide)", () => {
  assert.equal(maxShiftPercent(1), 0);
  assert.ok(Math.abs(maxShiftPercent(1.18) - 9) < 1e-9);
  assert.equal(clampShift(-50, 1.18), -maxShiftPercent(1.18));
  assert.equal(clampShift(50, 1.18), maxShiftPercent(1.18));
  assert.equal(clampShift(3, 1), 0);
});

test("le mouvement par défaut est sûr sur toute la course", () => {
  assert.equal(isMotionSafe(DEFAULT_MOTION), true);
  for (let step = 0; step <= 100; step += 1) {
    const { scale, shift } = frameAt(step / 100);
    assert.ok(scale >= 1);
    assert.ok(Math.abs(shift) <= maxShiftPercent(scale) + 1e-9);
  }
});

test("un mouvement qui révélerait un bord vide est détecté", () => {
  assert.equal(isMotionSafe({ scaleFrom: 1, scaleTo: 1.05, shiftTo: -10 }), false);
  assert.equal(isMotionSafe({ scaleFrom: 0.9, scaleTo: 1.2, shiftTo: 0 }), false);
});
