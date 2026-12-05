"use client";

// Chef d'orchestre du hero (niveau « full » seulement) : phrase du H1 toutes les 3,5 s, flyers de la roue,
// et attribut data-hero-motion (« on » / « paused ») lu par hero.css et par la roue 3D.
// Tout s'arrête quand le hero sort de l'écran, quand l'onglet est caché ou avec le bouton pause.
import { useEffect, useRef, useState } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { getDeviceTier, prefersReducedMotion } from "@/lib/device-tier";
import { createHeroFlyers } from "./hero-flyers";

const TITLE_INTERVAL_MS = 3500;

export default function HeroMotion() {
  const { tier } = useImmersion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const syncRef = useRef<(() => void) | null>(null);
  const pausedRef = useRef(false);
  const [enabled, setEnabled] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = canvas?.closest("section");
    const wheel = section?.querySelector<HTMLElement>('[data-anim="wheel-slide"]');
    const text = section?.querySelector<HTMLElement>('[data-anim="text"]');
    if (!canvas || !section || !wheel || !text) return;
    if (getDeviceTier() !== "full" || prefersReducedMotion()) return;

    const variants = Array.from(section.querySelectorAll<HTMLElement>(".hero-variant"));
    const flyers = createHeroFlyers(canvas, wheel, text);
    let current = 0;
    let timer = 0;
    let visible = false;

    const show = (next: number) => {
      variants.forEach((variant, index) => {
        variant.dataset.state = index === next ? "active" : index === current ? "leaving" : "idle";
        variant.setAttribute("aria-hidden", String(index !== next));
      });
      current = next;
    };

    const sync = () => {
      const run = visible && !document.hidden && !pausedRef.current;
      section.dataset.heroMotion = run ? "on" : "paused";
      window.clearInterval(timer);
      if (run) {
        timer = window.setInterval(() => show((current + 1) % variants.length), TITLE_INTERVAL_MS);
        flyers.start();
      } else {
        flyers.stop();
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      setEnabled(true);
      sync();
    });
    observer.observe(section);
    document.addEventListener("visibilitychange", sync);
    syncRef.current = sync;

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.clearInterval(timer);
      flyers.destroy();
      document.documentElement.removeAttribute("data-motion-paused");
      delete section.dataset.heroMotion;
      show(0);
      syncRef.current = null;
      setEnabled(false);
    };
  }, [tier]);

  const toggle = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    // La pause vaut aussi pour le fond du site
    document.documentElement.toggleAttribute("data-motion-paused", pausedRef.current);
    syncRef.current?.();
  };

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
      {enabled && (
        <button
          type="button"
          onClick={toggle}
          aria-label={paused ? "Relancer les animations" : "Mettre les animations en pause"}
          className="absolute bottom-2 right-20 z-20 flex size-11 items-center justify-center rounded-full text-muted transition-colors hover:text-neon"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
            <path d={paused ? "M8 5v14l11-7z" : "M7 5h4v14H7zM13 5h4v14h-4z"} />
          </svg>
        </button>
      )}
    </>
  );
}
