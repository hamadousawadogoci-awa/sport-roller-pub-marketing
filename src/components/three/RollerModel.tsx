"use client";

// Roller en ligne procédural (sans fichier .glb) : chaussure noire extrudée (profil 2D biseauté) soulignée d'un
// liseré néon, platine, sangles néon et 4 roues en InstancedMesh (bandage, moyeu, néon = 3 appels de dessin).
// Environ 17 000 triangles, presque tous dans les roues. Orientation : pointe vers +X, hauteur Y, axe des roues Z.
// L'angle des roues est lu à chaque image dans `wheelAngle` (radians) : la scène le pilote, ce composant ne gère rien d'autre.
// Remplaçable plus tard par un .glb (useGLTF) en gardant la même interface (ref de groupe + wheelAngle).
import { useFrame } from "@react-three/fiber";
import { forwardRef, useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import type { Group, InstancedMesh } from "three";
import {
  BoxGeometry,
  BufferGeometry,
  ExtrudeGeometry,
  LineBasicMaterial,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Shape,
  Vector3,
} from "three";
import { readCharteColors } from "./charte-colors";
import { createHubGeometry, createNeonGeometry, createTireGeometry } from "./wheel-geometry";

const WHEEL_RADIUS = 0.27;
const WHEEL_X = [-0.85, -0.28, 0.29, 0.86] as const;
const WHEEL_PHASE = 0.9; // décalage entre roues : le repère lumineux n'est jamais au même endroit sur les quatre

const BOOT_DEPTH = 0.46;
const BOOT_BEVEL = 0.05;
const OUTLINE_Z = BOOT_DEPTH / 2 + BOOT_BEVEL + 0.003;

/** Le roller est centré ici (le pivot de rotation passe par le milieu de la chaussure). */
const CENTER_X = 0.15;
const CENTER_Y = 0.8;
/** Hauteur du sol (bas des roues) par rapport au pivot, en unités du modèle. */
export const ROLLER_FLOOR_Y = -CENTER_Y;

/** Profil de la chaussure vu de côté, pointe vers +X. */
function createBootShape(): Shape {
  const shape = new Shape();
  shape.moveTo(-1.15, 0.42);
  shape.lineTo(1.2, 0.42);
  shape.quadraticCurveTo(1.45, 0.42, 1.46, 0.66);
  shape.quadraticCurveTo(1.46, 0.84, 1.3, 0.88);
  shape.lineTo(0.9, 0.96);
  shape.quadraticCurveTo(0.5, 1.04, 0.38, 1.2);
  shape.lineTo(0.3, 1.52);
  shape.lineTo(-0.7, 1.6);
  shape.quadraticCurveTo(-0.95, 1.5, -0.98, 1.1);
  shape.quadraticCurveTo(-1.15, 0.8, -1.15, 0.42);
  return shape;
}

function createBootGeometry(shape: Shape): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, {
    depth: BOOT_DEPTH,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: BOOT_BEVEL,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  geometry.translate(0, 0, -BOOT_DEPTH / 2);
  return geometry;
}

/** Contour néon de la chaussure : une boucle sur chaque flanc, posée sur la face plate (là où commence le biseau). */
function createOutlineGeometry(shape: Shape): BufferGeometry {
  const points = shape.getPoints(8);
  const vertices: Vector3[] = [];
  for (const z of [OUTLINE_Z, -OUTLINE_Z]) {
    points.forEach((p, index) => {
      const next = points[(index + 1) % points.length] ?? p;
      vertices.push(new Vector3(p.x, p.y, z), new Vector3(next.x, next.y, z));
    });
  }
  return new BufferGeometry().setFromPoints(vertices);
}

type RollerModelProps = {
  /** Angle de rotation des roues en radians, mis à jour par la scène (lu à chaque image). */
  wheelAngle: RefObject<number>;
};

const RollerModel = forwardRef<Group, RollerModelProps>(function RollerModel({ wheelAngle }, ref) {
  const { geometries, materials } = useMemo(() => {
    const colors = readCharteColors();
    const shape = createBootShape();
    return {
      geometries: {
        boot: createBootGeometry(shape),
        outline: createOutlineGeometry(shape),
        frame: new BoxGeometry(2.2, 0.2, 0.07),
        strap: new BoxGeometry(1, 0.085, BOOT_DEPTH + BOOT_BEVEL * 2 + 0.04),
        tire: createTireGeometry(),
        hub: createHubGeometry(),
        neon: createNeonGeometry(),
      },
      materials: {
        boot: new MeshStandardMaterial({
          color: colors.asphalt,
          emissive: colors.asphaltEdge,
          emissiveIntensity: 0.7,
          roughness: 0.45,
          metalness: 0.25,
        }),
        frame: new MeshStandardMaterial({
          color: colors.surface,
          emissive: colors.asphaltEdge,
          emissiveIntensity: 0.6,
          roughness: 0.35,
          metalness: 0.5,
        }),
        tire: new MeshStandardMaterial({
          color: colors.neonMid,
          emissive: colors.neonMid,
          emissiveIntensity: 0.55,
          roughness: 0.5,
          metalness: 0.1,
        }),
        hub: new MeshStandardMaterial({
          color: colors.surface,
          emissive: colors.asphaltEdge,
          emissiveIntensity: 0.6,
          roughness: 0.4,
          metalness: 0.35,
        }),
        neon: new MeshBasicMaterial({ color: colors.neon, toneMapped: false }),
        line: new LineBasicMaterial({ color: colors.neon, toneMapped: false }),
      },
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(geometries).forEach((geometry) => geometry.dispose());
      Object.values(materials).forEach((material) => material.dispose());
    },
    [geometries, materials],
  );

  // Roues : une matrice par instance, recalculée seulement quand l'angle change
  const tireRef = useRef<InstancedMesh>(null);
  const hubRef = useRef<InstancedMesh>(null);
  const neonRef = useRef<InstancedMesh>(null);
  const applied = useRef(Number.NaN);
  const dummy = useMemo(() => new Object3D(), []);

  const applyWheelAngle = useCallback(
    (angle: number) => {
      applied.current = angle;
      const meshes = [tireRef.current, hubRef.current, neonRef.current];
      WHEEL_X.forEach((x, index) => {
        dummy.position.set(x, WHEEL_RADIUS, 0);
        dummy.rotation.set(0, 0, angle + index * WHEEL_PHASE);
        dummy.scale.setScalar(WHEEL_RADIUS);
        dummy.updateMatrix();
        meshes.forEach((mesh) => {
          if (!mesh) return;
          mesh.setMatrixAt(index, dummy.matrix);
          mesh.instanceMatrix.needsUpdate = true;
        });
      });
    },
    [dummy],
  );

  useLayoutEffect(() => {
    applyWheelAngle(wheelAngle.current);
  }, [applyWheelAngle, wheelAngle]);

  useFrame(() => {
    if (wheelAngle.current !== applied.current) applyWheelAngle(wheelAngle.current);
  });

  return (
    <group ref={ref}>
      <group position={[-CENTER_X, -CENTER_Y, 0]}>
        <mesh geometry={geometries.boot} material={materials.boot} />
        <lineSegments geometry={geometries.outline} material={materials.line} />
        {/* Sangles néon : cuff et cou-de-pied */}
        <mesh geometry={geometries.strap} material={materials.neon} position={[-0.3, 1.32, 0]} rotation={[0, 0, 0.06]} scale={[1.05, 1, 1]} />
        <mesh geometry={geometries.strap} material={materials.neon} position={[0.72, 0.99, 0]} rotation={[0, 0, 0.2]} scale={[0.5, 1, 1]} />
        {/* Platine */}
        <mesh geometry={geometries.frame} material={materials.frame} position={[0, 0.32, 0]} />
        {/* Roues */}
        <instancedMesh ref={tireRef} args={[geometries.tire, materials.tire, WHEEL_X.length]} frustumCulled={false} />
        <instancedMesh ref={hubRef} args={[geometries.hub, materials.hub, WHEEL_X.length]} frustumCulled={false} />
        <instancedMesh ref={neonRef} args={[geometries.neon, materials.neon, WHEEL_X.length]} frustumCulled={false} />
      </group>
    </group>
  );
});

export default RollerModel;
