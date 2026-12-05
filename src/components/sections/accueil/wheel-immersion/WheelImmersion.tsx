"use client";

// « Immersion dans la roue » : passage entre le hero et la vidéo. Scène collée (position: sticky),
// pilotée par le défilement (jamais bloqué). Lite, mouvement réduit, sans JavaScript : roue fixe et phrase.
import { useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { getDeviceTier } from "@/lib/device-tier";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { createWheelScene, phase } from "./wheel-canvas";
import { buildWheel } from "./wheel-geometry";
import "./wheel-immersion.css";

// Dessin fixe : un seul chemin
const STILL = buildWheel(true)
  .map(({ home }) => `M${home.map(([x, y]) => `${(x * 100).toFixed(1)} ${(y * 100).toFixed(1)}`).join("L")}Z`)
  .join("");

export default function WheelImmersion() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { tier } = useImmersion();

  useGSAP(
    () => {
      const root = rootRef.current;
      const canvas = root?.querySelector("canvas");
      const phrase = root?.querySelector<HTMLElement>(".wi-phrase");
      if (!root || !canvas || !phrase || getDeviceTier() !== "full") return;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const draw = createWheelScene(canvas);
        // Section suivante : sa carte est maintenue au centre tant qu'elle n'a pas atteint le haut de l'écran
        const next = root.nextElementSibling;
        const rise = next?.querySelector<HTMLElement>("[data-rise]");
        const state = { p: 0 };
        let frame = 0;
        let visible = false;

        const render = (time: number) => {
          frame = 0;
          if (!visible || document.hidden) return;
          draw(state.p, time);
          phrase.style.opacity = String(phase(state.p, 0.28, 0.44) * (1 - phase(state.p, 0.64, 0.72)));
          if (next && rise) {
            const offset = next.getBoundingClientRect().top;
            const hold = offset > 0 && offset < window.innerHeight;
            rise.style.transform = hold ? `translate3d(0, ${-offset}px, 0)` : "";
          }
          frame = requestAnimationFrame(render);
        };
        const wake = () => {
          if (visible && !document.hidden && !frame) frame = requestAnimationFrame(render);
        };

        gsap.to(state, {
          p: 1,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: 0.3 },
        });
        const observer = new IntersectionObserver(([entry]) => {
          visible = Boolean(entry?.isIntersecting);
          if (!visible && rise) rise.style.transform = "";
          wake();
        });
        observer.observe(root);
        document.addEventListener("visibilitychange", wake);
        ScrollTrigger.refresh();

        return () => {
          observer.disconnect();
          document.removeEventListener("visibilitychange", wake);
          cancelAnimationFrame(frame);
          if (rise) rise.style.transform = "";
          phrase.style.opacity = "";
        };
      });
      return () => mm.revert();
    },
    { dependencies: [tier], revertOnUpdate: true },
  );

  return (
    <div ref={rootRef} className="wi ink-dark">
      <div className="wi-stage">
        <canvas aria-hidden="true" />
        <svg aria-hidden="true" className="wi-still" viewBox="-104 -104 208 208" focusable="false">
          <path d={STILL} />
        </svg>
        <p className="wi-phrase font-display uppercase">Suivez la course</p>
      </div>
    </div>
  );
}
