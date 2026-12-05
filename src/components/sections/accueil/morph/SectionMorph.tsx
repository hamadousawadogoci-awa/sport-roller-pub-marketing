"use client";

// Passage entre deux sections : bande d'une demi-hauteur d'écran dont les filaments suivent le défilement
// (jamais de blocage de la molette), avec un éclair bref à mi-course. Décor pur.
// Masqué en lite, mouvement réduit et sans JavaScript (morph.css). Aucun calcul hors écran.
import { useEffect, useRef } from "react";
import { createMorph, type MorphShape } from "./morph-canvas";
import "./morph.css";

export default function SectionMorph({ from, to }: { from: MorphShape; to: MorphShape }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = root?.querySelector("canvas");
    if (!root || !canvas) return;
    const draw = createMorph(canvas, from, to);
    let frame = 0;
    let visible = false;
    let previous: number | null = null;

    const update = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      const box = root.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, (window.innerHeight - box.top) / (window.innerHeight + box.height)));
      draw(progress);
      if (previous !== null && previous < 0.5 !== progress < 0.5) {
        const flash = root.querySelector<HTMLElement>(".morph-flash");
        flash?.classList.remove("is-on");
        void flash?.offsetWidth; // relance l'animation
        flash?.classList.add("is-on");
      }
      previous = progress;
    };
    const request = () => {
      if (visible && !frame) frame = requestAnimationFrame(update);
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      request();
    });
    observer.observe(root);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      cancelAnimationFrame(frame);
    };
  }, [from, to]);

  return (
    <div ref={rootRef} aria-hidden="true" className="section-morph ink-dark">
      <canvas />
      <div className="morph-flash" />
    </div>
  );
}
