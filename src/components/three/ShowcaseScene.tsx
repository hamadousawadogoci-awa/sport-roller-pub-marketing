"use client";

// Scène 7 : le roller en 3D sur un halo. Elle ne contient AUCUNE timeline : elle lit, à chaque tick GSAP, la
// rotation (en degrés) d'un élément « pilote » du repli SVG, animé par la timeline de la scène (scrub au défilement).
// Cette valeur est appliquée sur l'objet three via une ref, puis une image est demandée (ping, qui passe le canvas
// en rendu continu pendant le mouvement). Les roues tournent selon la vitesse de défilement de la page.
// Aucun mouvement automatique : à l'arrêt du défilement, plus aucun rendu.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { DoubleSide, MathUtils, MeshBasicMaterial, RingGeometry, CircleGeometry } from "three";
import { gsap } from "@/lib/gsap";
import { readCharteColors } from "./charte-colors";
import GlowSprite from "./GlowSprite";
import NeonLights from "./NeonLights";
import RollerModel, { ROLLER_FLOOR_Y } from "./RollerModel";
import { useSceneActivity, type SceneProps } from "./scene-types";

const SCALE = 0.7;
const BASE_YAW = -0.5; // trois quarts au départ
const BASE_PITCH = 0.22; // on regarde un peu d'en haut
const WHEEL_PER_PIXEL = 0.012; // radians de roue par pixel de défilement
const MAX_SCROLL_STEP = 80; // un saut de page (ancre) ne doit pas affoler les roues
const EPSILON = 0.01;
const FLOOR_Y = ROLLER_FLOOR_Y * SCALE;

/** Halo au sol : disque diffus et anneau néon, à plat sous le roller. */
function FloorHalo() {
  const { geometries, materials } = useMemo(() => {
    const { neon } = readCharteColors();
    return {
      geometries: { disc: new CircleGeometry(1.05, 48), ring: new RingGeometry(0.98, 1.05, 64) },
      materials: {
        disc: new MeshBasicMaterial({ color: neon, transparent: true, opacity: 0.14, depthWrite: false, toneMapped: false }),
        ring: new MeshBasicMaterial({ color: neon, transparent: true, opacity: 0.75, side: DoubleSide, toneMapped: false }),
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
    <group position={[0, FLOOR_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh geometry={geometries.disc} material={materials.disc} />
      <mesh geometry={geometries.ring} material={materials.ring} position={[0, 0, 0.002]} />
    </group>
  );
}

export default function ShowcaseScene({ driver, onReady }: SceneProps) {
  const { ping } = useSceneActivity();
  const invalidate = useThree((state) => state.invalidate);
  const spin = useRef<Group>(null);
  const yawDegrees = useRef(0);
  const wheelAngle = useRef(0);
  const readyRef = useRef(false);
  const onReadyRef = useRef(onReady);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  // Lecture de la timeline GSAP (rotation du pilote) et de la vitesse de défilement
  useEffect(() => {
    const read = () => (driver ? Number(gsap.getProperty(driver, "rotation")) || 0 : 0);
    let lastScrollY = window.scrollY;
    yawDegrees.current = read();
    invalidate();

    const onTick = () => {
      const next = read();
      const scrollY = window.scrollY;
      const step = MathUtils.clamp(scrollY - lastScrollY, -MAX_SCROLL_STEP, MAX_SCROLL_STEP);
      lastScrollY = scrollY;
      const turned = Math.abs(next - yawDegrees.current) > EPSILON;
      yawDegrees.current = next;
      // Défiler vers le bas fait avancer le roller : roues dans le sens horaire vu de face (rotation Z négative)
      if (step !== 0) wheelAngle.current -= step * WHEEL_PER_PIXEL;
      if (turned || step !== 0) ping();
    };
    gsap.ticker.add(onTick);
    return () => gsap.ticker.remove(onTick);
  }, [driver, invalidate, ping]);

  useFrame(() => {
    const group = spin.current;
    if (!group) return;
    group.rotation.y = BASE_YAW + MathUtils.degToRad(yawDegrees.current);

    if (!readyRef.current) {
      readyRef.current = true;
      // Après le rendu de cette image : le fondu SVG vers canvas peut commencer
      requestAnimationFrame(() => onReadyRef.current());
    }
  });

  return (
    <>
      <NeonLights />
      <GlowSprite size={3.2} opacity={0.4} position={[0, 0, -0.9]} />
      <group rotation={[BASE_PITCH, 0, 0]}>
        <FloorHalo />
        <group scale={SCALE}>
          <RollerModel ref={spin} wheelAngle={wheelAngle} />
        </group>
      </group>
    </>
  );
}
