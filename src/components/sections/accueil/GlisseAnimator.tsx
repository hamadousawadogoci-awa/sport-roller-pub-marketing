"use client";

// Animateur de la scène 2 : enveloppe le balisage serveur (children) et charge la logique d'animation
// (glisse-timeline, ≈ 4 Ko) par import() quand la scène est à un écran. Rien n'est chargé en niveau static.
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";

export default function GlisseAnimator({ children }: { children: React.ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const { tier } = useImmersion();
  const isStatic = tier === "static";

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || isStatic) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void import("./glisse-timeline").then(({ initGlisse }) => {
          if (!cancelled) cleanup = initGlisse(section);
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
  }, [isStatic]);

  return (
    <section
      ref={sectionRef}
      id="glisse"
      aria-labelledby="titre-glisse"
      // Niveau static forcé (?immersion=static) : même composition fixe que le mouvement réduit (variante `calm:`)
      data-calm={isStatic ? "" : undefined}
      className="ink-dark relative h-[180svh] overflow-x-clip md:h-[250svh] calm:h-auto"
    >
      {children}
    </section>
  );
}
