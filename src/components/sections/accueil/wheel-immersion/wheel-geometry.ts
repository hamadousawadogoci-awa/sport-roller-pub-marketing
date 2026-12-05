// Roue de roller en facettes : triangles calculés une seule fois (canvas animé et dessin fixe).
// Coordonnées en « rayons de roue » autour du centre.
export type Point = [number, number];
export type Facet = {
  /** Sommets dans la roue assemblée */
  home: [Point, Point, Point];
  /** Position dispersée du centre, en fraction de l'écran (-0,5 à 0,5) */
  scatter: Point;
  spin: number;
  size: number;
  alpha: number;
  delay: number;
  /** Distance au centre (0 à 1) : ordre d'allumage */
  radius: number;
};

/** Rayon du trou central du moyeu : c'est par là qu'apparaît la vidéo */
export const HUB_HOLE = 0.2;
const SPOKES = 6;

const polar = (r: number, a: number): Point => [Math.cos(a) * r, Math.sin(a) * r];

function ring(inner: number, outer: number, segments: number): Point[][] {
  const step = (Math.PI * 2) / segments;
  return Array.from({ length: segments }, (_, i) => {
    const a = i * step;
    return [
      [polar(inner, a), polar(outer, a), polar(outer, a + step)],
      [polar(inner, a), polar(outer, a + step), polar(inner, a + step)],
    ];
  }).flat();
}

/** Un rayon : bande effilée du moyeu à la jante, découpée en `parts` quadrilatères */
function spokes(parts: number): Point[][] {
  const triangles: Point[][] = [];
  for (let s = 0; s < SPOKES; s++) {
    const a = (s / SPOKES) * Math.PI * 2 - Math.PI / 2;
    const at = (i: number, side: number) => {
      const t = i / parts;
      const r = 0.36 + t * 0.4;
      return polar(r, a + (side * (0.065 - t * 0.025)) / r);
    };
    for (let i = 0; i < parts; i++) {
      triangles.push([at(i, -1), at(i + 1, -1), at(i + 1, 1)], [at(i, -1), at(i + 1, 1), at(i, 1)]);
    }
  }
  return triangles;
}

/** Environ 80 facettes (compact) ou 200 */
export function buildWheel(compact: boolean): Facet[] {
  const triangles = compact
    ? [...ring(0.8, 1, 22), ...spokes(1), ...ring(HUB_HOLE, 0.35, 12)]
    : [...ring(0.84, 1, 48), ...ring(0.76, 0.81, 32), ...spokes(3), ...ring(HUB_HOLE, 0.35, 15)];
  // Hasard reproductible : mêmes positions à chaque visite et entre serveur et navigateur
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return triangles.map((points) => {
    const home = points as Facet["home"];
    const cx = (home[0][0] + home[1][0] + home[2][0]) / 3;
    const cy = (home[0][1] + home[1][1] + home[2][1]) / 3;
    return {
      home,
      scatter: [random() - 0.5, random() - 0.5],
      spin: (random() - 0.5) * 3,
      size: 0.45 + random() * 1.1,
      alpha: 0.18 + random() * 0.6,
      delay: random() * 0.08,
      radius: Math.min(1, Math.hypot(cx, cy)),
    };
  });
}
