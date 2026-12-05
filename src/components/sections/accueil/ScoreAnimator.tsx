"use client";

// Animateur de la scène 5 : charge la timeline (≈ 1 Ko) quand la scène approche. Rien en niveau static.
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";

export default function ScoreAnimator({
  children,
}: {
  children: React.ReactNode;
}) {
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
        void import("./score-timeline").then(({ initScore }) => {
          if (!cancelled) cleanup = initScore(section);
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
      id="score"
      aria-labelledby="titre-score"
      data-theme="mint"
      className="relative overflow-x-clip"
    >
      {children}
    </section>
  );
}
