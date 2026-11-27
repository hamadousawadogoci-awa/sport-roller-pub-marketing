// Données de la carte schématique d'Abidjan (scène 4 de l'accueil). Plan « façon métro », pas une vraie carte :
// le nord est en haut, les positions sont approximatives mais l'ordre géographique est respecté.
// Repère : viewBox 1000 × 1100. Les communes viennent de la source unique `communes.ts` (jamais recopiées).
import { getCommune, type Commune } from "./communes";

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 1100;

export type Station = { commune: Commune; x: number; y: number; labelSide: "left" | "right" | "top" | "bottom" };

// Ordre du tracé (storyboard, scène 4) : de l'ouest vers l'est par le nord, puis retour par le centre et le sud.
const ROUTE: readonly { slug: string; x: number; y: number; labelSide: Station["labelSide"] }[] = [
  { slug: "songon", x: 90, y: 440, labelSide: "top" },
  { slug: "yopougon", x: 240, y: 520, labelSide: "bottom" },
  { slug: "attecoube", x: 400, y: 470, labelSide: "left" },
  { slug: "adjame", x: 480, y: 370, labelSide: "left" },
  { slug: "abobo", x: 500, y: 230, labelSide: "left" },
  { slug: "anyama", x: 540, y: 80, labelSide: "right" },
  { slug: "cocody", x: 720, y: 340, labelSide: "top" },
  { slug: "bingerville", x: 900, y: 290, labelSide: "bottom" },
  { slug: "plateau", x: 560, y: 520, labelSide: "left" },
  { slug: "treichville", x: 580, y: 670, labelSide: "left" },
  { slug: "marcory", x: 700, y: 750, labelSide: "left" },
  { slug: "koumassi", x: 830, y: 700, labelSide: "top" },
  { slug: "port-bouet", x: 740, y: 910, labelSide: "right" },
];

export const stations: readonly Station[] = ROUTE.map(({ slug, ...rest }) => {
  const commune = getCommune(slug);
  if (!commune) throw new Error(`Commune inconnue dans la carte : ${slug}`);
  return { commune, ...rest };
});

/** Courbe lissée (Catmull-Rom convertie en Bézier) qui passe exactement par chaque station. */
function smoothPath(points: readonly { x: number; y: number }[]): string {
  const fmt = (n: number) => Math.round(n * 10) / 10;
  const first = points[0];
  if (!first) return "";
  let d = `M${first.x} ${first.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    if (!p1 || !p2) continue;
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${p2.x} ${p2.y}`;
  }
  return d;
}

export const ROUTE_PATH = smoothPath(stations);

// Décor : lagune Ébrié (bande sombre entre le nord et le sud de la ville) et océan (en bas).
export const LAGOON_PATH =
  "M0 575C120 590 220 560 330 585C430 607 470 560 560 590C640 618 700 585 780 560C860 535 930 560 1000 540V640C930 665 860 650 790 670C720 690 650 640 590 700C540 750 470 700 400 690C300 675 200 700 100 660C60 645 30 650 0 660Z";
export const SEA_PATH = "M0 985C150 960 300 1010 470 990C640 970 800 1010 1000 975V1100H0Z";
