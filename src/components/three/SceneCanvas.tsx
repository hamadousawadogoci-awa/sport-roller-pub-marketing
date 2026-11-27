"use client";

// <Canvas> commun à toutes les scènes 3D. Chargé uniquement par ThreeSlot (next/dynamic, ssr: false) :
// three et R3F n'entrent donc jamais dans le JS initial de la page.
//  - DPR [1, 1,5] sur mobile, [1, 2] sur ordinateur ; antialiasing coupé sur mobile ;
//  - rendu « à la demande » au repos, continu seulement pendant un mouvement (la scène le signale via ping) ;
//  - rendu arrêté hors écran et quand l'onglet est caché (paused) ;
//  - PerformanceMonitor : baisse d'abord le DPR, puis demande le repli (onFail) si les fps restent trop bas.
import { Canvas, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SceneActivityContext, type SceneName, type SceneProps } from "./scene-types";

// Chaque scène est un chunk à part, chargé au premier rendu du Canvas (jamais dans le JS initial de la page)
const SCENES = {
  wheel: lazy(() => import("./HeroScene")),
  roller: lazy(() => import("./ShowcaseScene")),
} satisfies Record<SceneName, React.ComponentType<SceneProps>>;

const MOBILE_QUERY = "(max-width: 767px)";
const IDLE_MS = 250; // sans mouvement pendant ce délai, on repasse au rendu à la demande
const DPR_STEP = 0.25;

type SceneCanvasProps = SceneProps & {
  scene: SceneName;
  /** Hors écran ou onglet caché : plus aucun rendu. */
  paused: boolean;
  /** Contexte perdu ou machine trop lente : ThreeSlot retire le canvas et garde le repli. */
  onFail: () => void;
};

/** Relance une image à chaque changement d'état de rendu (dernière image au repos, reprise après pause). */
function FrameKicker({ animating, paused }: { animating: boolean; paused: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [animating, paused, invalidate]);
  return null;
}

export default function SceneCanvas({ scene, driver, onReady, paused, onFail }: SceneCanvasProps) {
  const isMobile = useMemo(() => window.matchMedia(MOBILE_QUERY).matches, []);
  const maxDpr = isMobile ? 1.5 : 2;

  // 1 = qualité maximale ; baisse par paliers si les fps s'effondrent
  const [quality, setQuality] = useState(1);
  const qualityRef = useRef(1);
  const [animating, setAnimating] = useState(false);
  const [session, setSession] = useState(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animatingRef = useRef(false);

  const ping = useCallback(() => {
    if (!animatingRef.current) {
      animatingRef.current = true;
      setAnimating(true);
      // Nouvelle session de mesure : les pauses entre deux mouvements ne doivent pas fausser les fps
      setSession((value) => value + 1);
    }
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      animatingRef.current = false;
      setAnimating(false);
    }, IDLE_MS);
  }, []);
  const activity = useMemo(() => ({ ping }), [ping]);

  useEffect(
    () => () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
    },
    [],
  );

  const handleDecline = useCallback(() => {
    if (qualityRef.current <= 0) {
      onFail();
      return;
    }
    qualityRef.current = Math.max(0, qualityRef.current - DPR_STEP);
    setQuality(qualityRef.current);
  }, [onFail]);

  const Scene = SCENES[scene];
  const dpr = useMemo<[number, number]>(
    () => [1, Math.round((1 + (maxDpr - 1) * quality) * 100) / 100],
    [maxDpr, quality],
  );

  return (
    <Canvas
      aria-hidden="true"
      className="pointer-events-none"
      dpr={dpr}
      flat
      frameloop={paused ? "never" : animating ? "always" : "demand"}
      camera={{ position: [0, 0, 4.4], fov: 30, near: 0.1, far: 20 }}
      gl={{ antialias: !isMobile, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        const element = gl.domElement;
        element.setAttribute("aria-hidden", "true");
        element.addEventListener("webglcontextlost", (event) => {
          event.preventDefault();
          onFail();
        });
      }}
    >
      <SceneActivityContext value={activity}>
        {/* Sans enfants : la clé le remet à zéro sans toucher à la scène */}
        <PerformanceMonitor key={session} factor={quality} step={DPR_STEP} onDecline={handleDecline} />
        <Suspense fallback={null}>
          <Scene driver={driver} onReady={onReady} />
        </Suspense>
        <FrameKicker animating={animating} paused={paused} />
      </SceneActivityContext>
    </Canvas>
  );
}
