"use client";

// Lecteur de la présentation motion : scène 16:9 mise à l'échelle, vidéo maîtresse, timeline GSAP pilotée
// par video.currentTime, commandes (masquées en mode ?record=1) et raccourcis clavier.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { buildMasterTimeline } from "./build-master-timeline";
import MotionControls from "./MotionControls";
import MotionStage from "./MotionStage";
import { STAGE_HEIGHT, STAGE_WIDTH } from "./motion-timeline";
import StartScreen from "./StartScreen";
import { useFullscreen } from "./use-fullscreen";
import { useMotionClock } from "./use-motion-clock";

const HIDE_DELAY_MS = 2500;
const SKIP_SECONDS = 5;

declare global {
  interface Window {
    /** Mode ?render=1 : place la timeline à l'instant t (secondes) — utilisé par l'export vidéo. */
    __motionRender?: (t: number) => void;
  }
}

export default function MotionPlayer({ record, render = false }: { record: boolean; render?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const clock = useMotionClock(videoRef, tlRef, render);
  const fullscreen = useFullscreen(rootRef);
  const [controlsVisible, setControlsVisible] = useState(true);

  // Échelle : la scène 1920×1080 tient dans la fenêtre (bandes noires), recalculée au redimensionnement
  useLayoutEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage) return;
    const fit = () => {
      const scale = Math.min(root.clientWidth / STAGE_WIDTH, root.clientHeight / STAGE_HEIGHT);
      stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
      stage.style.visibility = "visible";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // Timeline maîtresse : reconstruite si la préférence de mouvement change
  useGSAP(
    () => {
      const stage = stageRef.current;
      if (!stage) return;
      const mm = gsap.matchMedia();
      mm.add({ reduce: "(prefers-reduced-motion: reduce)", normal: "(prefers-reduced-motion: no-preference)" }, (ctx) => {
        const tl = buildMasterTimeline(stage, Boolean(ctx.conditions?.reduce));
        tlRef.current = tl;
        return () => {
          if (tlRef.current === tl) tlRef.current = null;
          tl.kill();
        };
      });
      return () => mm.revert();
    },
    { scope: stageRef },
  );

  // Mode export : horloge interne à l'arrêt, le script d'export impose le temps de chaque image
  const { seek } = clock;
  useEffect(() => {
    if (!render) return;
    window.__motionRender = (t: number) => seek(t);
    return () => {
      delete window.__motionRender;
    };
  }, [render, seek]);

  // Lancement : en mode enregistrement, plein écran puis lecture depuis 0 (geste de l'utilisateur obligatoire)
  const start = useCallback(() => {
    if (record) {
      void fullscreen.enter();
      void clock.restart();
    } else {
      void clock.play();
    }
  }, [record, fullscreen, clock]);

  // Raccourcis : Espace = lecture/pause, F = plein écran, flèches = ±5 s (actifs aussi en mode enregistrement)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const onControl = target?.closest("button, a, input") != null;
      switch (event.key) {
        case " ":
          // Sur un bouton, Espace le déclenche déjà : pas de double action
          if (onControl) return;
          event.preventDefault();
          if (clock.started) clock.toggle();
          else start();
          break;
        case "f":
        case "F":
          event.preventDefault();
          void fullscreen.toggle();
          break;
        case "ArrowLeft":
        case "ArrowRight":
          // Le curseur de progression gère déjà les flèches sur lui-même
          if (target instanceof HTMLInputElement) return;
          event.preventDefault();
          clock.skip(event.key === "ArrowRight" ? SKIP_SECONDS : -SKIP_SECONDS);
          break;
        default:
          return;
      }
      setControlsVisible(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clock, fullscreen, start]);

  // Barre auto-masquée après 2,5 s sans mouvement (seulement pendant la lecture)
  useEffect(() => {
    if (record) return;
    const root = rootRef.current;
    if (!root) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      setControlsVisible(true);
      clearTimeout(timer);
      timer = setTimeout(() => setControlsVisible(false), HIDE_DELAY_MS);
    };
    root.addEventListener("pointermove", wake);
    root.addEventListener("pointerdown", wake);
    root.addEventListener("focusin", wake);
    wake();
    return () => {
      clearTimeout(timer);
      root.removeEventListener("pointermove", wake);
      root.removeEventListener("pointerdown", wake);
      root.removeEventListener("focusin", wake);
    };
  }, [record, clock.playing]);

  const showBar = !record && clock.started && (controlsVisible || !clock.playing);
  const hideCursor = record || (clock.playing && !controlsVisible);

  return (
    <div
      ref={rootRef}
      className={`fixed inset-0 overflow-hidden bg-black ${hideCursor ? "cursor-none" : ""}`}
    >
      <MotionStage stageRef={stageRef} videoRef={videoRef} render={render} />
      {!render && !clock.started && <StartScreen record={record} onStart={start} />}
      {!record && clock.started && (
        <MotionControls
          visible={showBar}
          playing={clock.playing}
          time={clock.time}
          isFullscreen={fullscreen.isFullscreen}
          onToggle={clock.toggle}
          onSeek={clock.seek}
          onFullscreen={() => void fullscreen.toggle()}
        />
      )}
    </div>
  );
}
