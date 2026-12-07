"use client";

// Animateur de la séquence « moment » : enveloppe le balisage serveur et charge la timeline dès que la scène est
// proche (c'est la première scène après l'ouverture : en pratique, tout de suite). Rien en niveau static.
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";

export default function MomentAnimator({ children }: { children: React.ReactNode }) {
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
        void import("./moment-timeline").then(({ initMoment }) => {
          if (!cancelled) cleanup = initMoment(section, tier);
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
      id="moment"
      aria-labelledby="titre-moment"
      data-calm={isStatic ? "" : undefined}
      className="ink-dark relative overflow-x-clip bg-asphalt"
    >
      {children}
    </section>
  );
}
