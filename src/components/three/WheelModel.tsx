"use client";

// Roue de roller procédurale, même identité que la roue SVG : bandage sombre à liseré néon,
// moyeu à six trous, roulement central. 3 maillages = 3 appels de dessin, ≈ 4 300 triangles.
// Géométries et matériaux sont mémoïsés et libérés au démontage. Axe de la roue = Z.
import { forwardRef, useEffect, useMemo } from "react";
import type { Group } from "three";
import { MeshBasicMaterial, MeshStandardMaterial } from "three";
import { readCharteColors } from "./charte-colors";
import { createHubGeometry, createNeonGeometry, createTireGeometry } from "./wheel-geometry";

const WheelModel = forwardRef<Group>(function WheelModel(_props, ref) {
  const { geometries, materials } = useMemo(() => {
    const colors = readCharteColors();
    return {
      geometries: { tire: createTireGeometry(), hub: createHubGeometry(), neon: createNeonGeometry() },
      materials: {
        tire: new MeshStandardMaterial({
          color: colors.asphalt,
          emissive: colors.asphaltEdge,
          emissiveIntensity: 0.8,
          roughness: 0.55,
          metalness: 0.15,
        }),
        hub: new MeshStandardMaterial({
          color: colors.surface,
          emissive: colors.asphaltEdge,
          emissiveIntensity: 0.6,
          roughness: 0.4,
          metalness: 0.35,
        }),
        neon: new MeshBasicMaterial({ color: colors.neon, toneMapped: false }),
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

  return (
    <group ref={ref}>
      <mesh geometry={geometries.tire} material={materials.tire} />
      <mesh geometry={geometries.hub} material={materials.hub} />
      <mesh geometry={geometries.neon} material={materials.neon} />
    </group>
  );
});

export default WheelModel;
