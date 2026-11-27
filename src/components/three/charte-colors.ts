// Couleurs de la charte lues depuis les variables CSS (globals.css) : aucune valeur en dur côté 3D.
// À appeler côté client uniquement (les composants three sont chargés avec ssr: false).
import { Color } from "three";

const NAMES = {
  neon: "--color-neon",
  neonSoft: "--color-neon-soft",
  neonMid: "--color-neon-mid",
  surface: "--color-surface",
  asphalt: "--color-asphalt",
  asphaltEdge: "--color-asphalt-edge",
  text: "--color-text",
} as const;

export type CharteColors = { [K in keyof typeof NAMES]: Color };

export function readCharteColors(): CharteColors {
  const style = getComputedStyle(document.documentElement);
  const entries = Object.entries(NAMES).map(([key, cssVar]) => {
    // La valeur est un hex (#rrggbb) ; "gray" ne sert que de garde-fou si la variable manque
    const raw = style.getPropertyValue(cssVar).trim() || "gray";
    return [key, new Color(raw)] as const;
  });
  return Object.fromEntries(entries) as CharteColors;
}
