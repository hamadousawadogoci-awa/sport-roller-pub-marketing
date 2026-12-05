"use client";

// Section « Contactez-nous » entre le hero et la vidéo : les triangles forment la roue (scène collée,
// pilotée par le défilement, jamais bloqué), puis le contact apparaît par-dessus.
// Lite, mouvement réduit, écran bas, sans JavaScript : roue fixe et contact affiché directement.
import { useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { getDeviceTier } from "@/lib/device-tier";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import ContactPanel from "./ContactPanel";
import FloatingGoods from "./FloatingGoods";
import { createWheelScene } from "./wheel-canvas";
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
      if (!root || !canvas || getDeviceTier() !== "full") return;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference) and (min-height: 600px)", () => {
        root.dataset.armed = "";
        const draw = createWheelScene(canvas);
        const state = { p: 0 };
        let frame = 0;
        let visible = false;

        const render = (time: number) => {
          frame = 0;
          if (!visible || document.hidden) return;
          draw(state.p, time);
          root.style.setProperty("--p", state.p.toFixed(3));
          root.toggleAttribute("data-shown", state.p >= 0.55);
          frame = requestAnimationFrame(render);
        };
        const wake = () => {
          // Flottement du décor en pause hors écran ou onglet caché
          root.toggleAttribute("data-live", visible && !document.hidden);
          if (visible && !document.hidden && !frame) frame = requestAnimationFrame(render);
        };

        gsap.to(state, {
          p: 1,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: 0.3 },
        });
        const observer = new IntersectionObserver(([entry]) => {
          visible = Boolean(entry?.isIntersecting);
          wake();
        });
        observer.observe(root);
        document.addEventListener("visibilitychange", wake);
        ScrollTrigger.refresh();

        return () => {
          observer.disconnect();
          document.removeEventListener("visibilitychange", wake);
          cancelAnimationFrame(frame);
          delete root.dataset.armed;
          delete root.dataset.shown;
          delete root.dataset.live;
          root.style.removeProperty("--p");
        };
      });
      return () => mm.revert();
    },
    { dependencies: [tier], revertOnUpdate: true },
  );

  return (
    <section ref={rootRef} aria-labelledby="titre-contact" data-no-reveal className="wi ink-dark">
      <div className="wi-stage">
        {/* Avant le canvas : le décor passe derrière la roue */}
        <FloatingGoods />
        <canvas aria-hidden="true" />
        <svg aria-hidden="true" className="wi-still" viewBox="-104 -104 208 208" focusable="false">
          <path d={STILL} />
        </svg>
        <ContactPanel />
      </div>
    </section>
  );
}
