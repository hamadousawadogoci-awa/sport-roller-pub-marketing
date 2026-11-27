"use client";

// Animateur de la scène 3 : enveloppe le balisage serveur (children) et charge la logique (services-timeline, puis
// matter-js depuis celle-ci) par import() quand la scène est à un écran. Rien n'est chargé en niveau static
// (mouvement réduit) : la grille s'affiche directement, sans flyers.
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";

export default function FlyerRain({ children }: { children: React.ReactNode }) {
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
        void import("./services-timeline").then(({ initServices }) => {
          if (!cancelled) cleanup = initServices(section, tier);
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
  }, [isStatic, tier]);

  return (
    <section
      ref={sectionRef}
      id="services"
      aria-labelledby="titre-services"
      data-calm={isStatic ? "" : undefined}
      // 200 svh : 100 svh de défilement pendant lequel la scène reste collée (sticky). Écran bas ou mouvement réduit : hauteur libre.
      className="relative h-[200svh] overflow-x-clip scroll-mt-16 short:h-auto calm:h-auto"
    >
      {children}
    </section>
  );
}
