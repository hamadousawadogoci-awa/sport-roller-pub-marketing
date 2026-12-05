"use client";

// Animateur de la scène 8 : charge la timeline quand la scène approche. Rien n'est chargé en niveau static.
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";

export default function ArriveeAnimator({ children }: { children: React.ReactNode }) {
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
        void import("./arrivee-timeline").then(({ initArrivee }) => {
          if (!cancelled) cleanup = initArrivee(section);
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
    <section ref={sectionRef} id="arrivee" aria-labelledby="titre-arrivee" className="ink-dark relative overflow-x-clip bg-asphalt">
      {children}
    </section>
  );
}
