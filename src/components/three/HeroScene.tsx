"use client";

// Scène 1 : la roue en 3D. Elle ne contient AUCUNE timeline : elle lit, à chaque tick GSAP, la rotation
// et la position de la roue SVG (les tweens de DepartScroll, au défilement).
// La sortie à droite est faite par le DOM (le canvas est dans le même calque « wheel-slide » que le SVG).
// Après l'élan de début, la roue continue de tourner lentement tant que le hero est animé
// (data-hero-motion="on", posé par HeroMotion : coupé hors écran, onglet caché ou bouton pause — WCAG 2.2.2).
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { Group } from "three";
import { MathUtils } from "three";
import { gsap } from "@/lib/gsap";
import GlowSprite from "./GlowSprite";
import NeonLights from "./NeonLights";
import { useSceneActivity, type SceneProps } from "./scene-types";
import WheelModel from "./WheelModel";

const BASE_YAW = -0.62; // trois quarts : on voit la face avant et la bande de roulement
const BASE_PITCH = 0.2;
const SLIDE_YAW = -0.5; // la roue se tourne un peu plus en quittant l'écran
const AUTO_SPIN_SPEED = 3.5; // rad/s au départ, tombe à 0 en AUTO_SPIN_MS
const AUTO_SPIN_MS = 4000;
const AUTO_SPIN_PAGE_LIMIT_MS = 7000; // au plus après le chargement de la page
const ROTATION_EPSILON = 0.01;
const IDLE_SPIN_SPEED = 0.45; // rad/s, rotation lente continue

export default function HeroScene({ driver, onReady }: SceneProps) {
  const { ping } = useSceneActivity();
  const invalidate = useThree((state) => state.invalidate);
  const tilt = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const readyRef = useRef(false);
  const onReadyRef = useRef(onReady);
  const driven = useRef({ rotation: 0, slide: 0 });
  const auto = useRef({ start: 0, end: 0, angle: 0 });
  const looping = useRef(false);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  // Branchement sur les timelines GSAP existantes (lecture seule, aucune logique dupliquée)
  useEffect(() => {
    const slideLayer = driver?.closest<HTMLElement>('[data-anim="wheel-slide"]') ?? null;
    const read = () => {
      const rotation = driver ? Number(gsap.getProperty(driver, "rotation")) || 0 : 0;
      const slide = slideLayer ? Number(gsap.getProperty(slideLayer, "xPercent")) || 0 : 0;
      return { rotation, slide };
    };

    const now = performance.now();
    auto.current = { start: now, end: Math.min(now + AUTO_SPIN_MS, AUTO_SPIN_PAGE_LIMIT_MS), angle: 0 };
    driven.current = read();
    invalidate();

    const hero = driver?.closest<HTMLElement>("section") ?? null;
    const onTick = () => {
      looping.current = hero?.dataset.heroMotion === "on";
      const next = read();
      const prev = driven.current;
      const changed =
        Math.abs(next.rotation - prev.rotation) > ROTATION_EPSILON || Math.abs(next.slide - prev.slide) > ROTATION_EPSILON;
      driven.current = next;
      if (changed || looping.current || performance.now() < auto.current.end) ping();
    };
    gsap.ticker.add(onTick);
    return () => gsap.ticker.remove(onTick);
  }, [driver, invalidate, ping]);

  useFrame((_state, delta) => {
    const group = spin.current;
    const tiltGroup = tilt.current;
    if (!group || !tiltGroup) return;

    // Rotation automatique de début : décroissance quadratique jusqu'à l'arrêt complet
    const now = performance.now();
    const { start, end } = auto.current;
    if (now < end) {
      const left = 1 - (now - start) / (end - start);
      auto.current.angle += AUTO_SPIN_SPEED * left * left * Math.min(delta, 0.05);
    }

    if (looping.current) auto.current.angle += IDLE_SPIN_SPEED * Math.min(delta, 0.05);

    const { rotation, slide } = driven.current;
    // Même sens que le SVG : une rotation positive est horaire à l'écran, donc négative en Z pour three
    group.rotation.z = -(MathUtils.degToRad(rotation) + auto.current.angle);
    tiltGroup.rotation.set(BASE_PITCH, BASE_YAW + (slide / 150) * SLIDE_YAW, 0);

    if (!readyRef.current) {
      readyRef.current = true;
      // Après le rendu de cette image : le fondu SVG vers canvas peut commencer
      requestAnimationFrame(() => onReadyRef.current());
    }
  });

  return (
    <>
      <NeonLights />
      <GlowSprite />
      <group ref={tilt}>
        <WheelModel ref={spin} />
      </group>
    </>
  );
}
