"use client";

// Animateur de la scène 7 : enveloppe le balisage serveur et charge la timeline quand la scène approche.
// Rien n'est chargé en niveau static. En lite, la timeline ajoute un flottement léger au roller SVG ;
// en full, elle pilote la rotation de la scène 3D. Un changement de niveau (repli WebGL) la réinitialise.
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";

export default function VitrineAnimator({ children }: { children: React.ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const { tier } = useImmersion();
  const isStatic = tier === "static";

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || tier === "static") return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void import("./vitrine-timeline").then(({ initVitrine }) => {
          if (!cancelled) cleanup = initVitrine(section, tier);
        });
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(section);

    return () => {
      cancelled = true;
      observer.disconnect();
      cleanup?.();
    };
  }, [tier]);

  return (
    <section
      ref={sectionRef}
      id="vitrine"
      aria-labelledby="titre-vitrine"
      data-calm={isStatic ? "" : undefined}
      className="ink-dark relative overflow-x-clip bg-asphalt"
    >
      {children}
    </section>
  );
}
