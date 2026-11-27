// Géométries de la roue de roller (procédurales, sans fichier .glb). Axe de la roue = Z.
// Pensé pour rester léger : 3 maillages (bandage, moyeu, néon) ≈ 4 500 triangles au total.
import {
  BufferGeometry,
  CircleGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Path,
  Shape,
  TorusGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Dimensions (rayon extérieur = 1). Mêmes proportions que la roue SVG (WheelIllustration).
const TIRE_OUTER = 1;
const TIRE_INNER = 0.7;
const TIRE_HALF_WIDTH = 0.23;
const TIRE_CORNER = 0.12;
const HUB_RADIUS = 0.72;
const HUB_HALF_DEPTH = 0.15;
const HOLE_RING = 0.44;
const HOLE_RADIUS = 0.15;
const HOLE_COUNT = 6;
const BEARING_RADIUS = 0.17;

/** Bandage : profil arrondi tourné autour de l'axe (48 segments). */
export function createTireGeometry(): BufferGeometry {
  const arc = (centerY: number, from: number, to: number) =>
    Array.from({ length: 5 }, (_, i) => {
      const a = from + ((to - from) * i) / 4;
      return new Vector2(TIRE_OUTER - TIRE_CORNER + TIRE_CORNER * Math.cos(a), centerY + TIRE_CORNER * Math.sin(a));
    });
  const profile = [
    new Vector2(TIRE_INNER, -TIRE_HALF_WIDTH),
    new Vector2(TIRE_OUTER - TIRE_CORNER, -TIRE_HALF_WIDTH),
    ...arc(-TIRE_HALF_WIDTH + TIRE_CORNER, -Math.PI / 2, 0),
    ...arc(TIRE_HALF_WIDTH - TIRE_CORNER, 0, Math.PI / 2),
    new Vector2(TIRE_INNER, TIRE_HALF_WIDTH),
    new Vector2(TIRE_INNER, -TIRE_HALF_WIDTH),
  ];
  const geometry = new LatheGeometry(profile, 48);
  geometry.rotateX(Math.PI / 2); // l'axe du tour passe de Y à Z
  return geometry;
}

/** Moyeu : disque extrudé percé de six trous et d'un alésage central (le roulement vient le combler). */
export function createHubGeometry(): BufferGeometry {
  const shape = new Shape();
  shape.absarc(0, 0, HUB_RADIUS, 0, Math.PI * 2, false);
  for (let i = 0; i < HOLE_COUNT; i++) {
    const angle = (i * Math.PI * 2) / HOLE_COUNT - Math.PI / 2;
    const hole = new Path();
    hole.absarc(HOLE_RING * Math.cos(angle), HOLE_RING * Math.sin(angle), HOLE_RADIUS, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const depth = HUB_HALF_DEPTH * 2 - 0.04;
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

/** Tous les éléments lumineux (un seul appel de dessin) : liserés, rebords des trous, roulement, repère. */
export function createNeonGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const front = HUB_HALF_DEPTH + 0.02;

  // Liseré néon sur la face avant du bandage et sur la bande de roulement
  parts.push(new TorusGeometry(0.88, 0.014, 4, 56).translate(0, 0, TIRE_HALF_WIDTH + 0.002));
  parts.push(new TorusGeometry(TIRE_OUTER + 0.002, 0.012, 4, 56));

  // Repère lumineux sur le bandage (rend la rotation lisible)
  parts.push(
    new TorusGeometry(0.88, 0.03, 5, 10, (Math.PI * 2) / 5)
      .rotateZ(Math.PI / 2 + 0.1)
      .translate(0, 0, TIRE_HALF_WIDTH + 0.004),
  );

  // Rebord lumineux des six trous du moyeu
  for (let i = 0; i < HOLE_COUNT; i++) {
    const angle = (i * Math.PI * 2) / HOLE_COUNT - Math.PI / 2;
    parts.push(
      new TorusGeometry(HOLE_RADIUS, 0.011, 4, 14).translate(
        HOLE_RING * Math.cos(angle),
        HOLE_RING * Math.sin(angle),
        front,
      ),
    );
  }

  // Roulement central : anneau + point lumineux
  parts.push(new TorusGeometry(BEARING_RADIUS, 0.035, 5, 20).translate(0, 0, front));
  parts.push(new CircleGeometry(0.06, 12).translate(0, 0, front + 0.004));

  // mergeGeometries exige des géométries de même type (toutes indexées ou toutes non indexées)
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const merged = mergeGeometries(flat);
  parts.forEach((part) => part.dispose());
  flat.forEach((part) => part.dispose());
  if (!merged) throw new Error("Fusion des géométries néon impossible");
  return merged;
}

export const WHEEL_DEPTH = TIRE_HALF_WIDTH;
