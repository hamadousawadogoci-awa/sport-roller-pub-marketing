// Calcul pur du lecteur « défilement → image » : à une progression de 0 à 1, associe l'échelle et le décalage
// horizontal de l'image. Aucun accès au navigateur : testable seul (tests/scroll-image.test.ts).
//
// Règle de sécurité : l'image doit toujours couvrir son cadre, sinon un bord vide apparaît.
// À l'échelle s, l'image dépasse de (s − 1) / 2 de chaque côté (en fraction de sa largeur) : le décalage
// ne peut donc pas dépasser cette marge. clampShift() applique cette limite.

export type ScrollImageMotion = {
  /** Échelle au début (1 = taille normale, image fixe) */
  scaleFrom: number;
  /** Échelle à la fin (travelling avant) */
  scaleTo: number;
  /** Décalage horizontal à la fin, en % de la largeur du cadre (négatif = vers la gauche) */
  shiftTo: number;
};

/** Mouvement par défaut : petit travelling avant, vers la droite de la photo (là où est la voiture). */
export const DEFAULT_MOTION: ScrollImageMotion = { scaleFrom: 1, scaleTo: 1.18, shiftTo: -4 };

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Plus grand décalage (en %, valeur absolue) possible à cette échelle sans révéler de bord vide. */
export function maxShiftPercent(scale: number): number {
  return Math.max(0, ((scale - 1) / 2) * 100);
}

export function clampShift(shift: number, scale: number): number {
  const limit = maxShiftPercent(scale);
  return Math.min(limit, Math.max(-limit, shift));
}

export type ScrollImageFrame = { scale: number; shift: number };

/** État de l'image à la progression donnée (0 = début, 1 = fin). */
export function frameAt(progress: number, motion: ScrollImageMotion = DEFAULT_MOTION): ScrollImageFrame {
  const p = clamp01(progress);
  const scale = motion.scaleFrom + (motion.scaleTo - motion.scaleFrom) * p;
  // `|| 0` : évite un « -0 » au début (motion.shiftTo négatif × 0)
  return { scale, shift: clampShift(motion.shiftTo * p, scale) || 0 };
}

/** Vrai si le mouvement ne peut jamais révéler de bord vide, pour toute progression. */
export function isMotionSafe(motion: ScrollImageMotion): boolean {
  for (let step = 0; step <= 100; step += 1) {
    const p = step / 100;
    const scale = motion.scaleFrom + (motion.scaleTo - motion.scaleFrom) * p;
    if (scale < 1 || Math.abs(motion.shiftTo * p) > maxShiftPercent(scale) + 1e-9) return false;
  }
  return true;
}
