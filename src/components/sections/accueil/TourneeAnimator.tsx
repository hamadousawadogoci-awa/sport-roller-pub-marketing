"use client";

// Animateur de la scène 4 : enveloppe le balisage serveur et charge la timeline (tournee-timeline + plugins
// DrawSVG et MotionPath) par import() quand la scène approche. Rien n'est chargé en niveau static.
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";

export default function TourneeAnimator({ children }: { children: React.ReactNode }) {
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
        void import("./tournee-timeline").then(({ initTournee }) => {
          // Niveau allégé : la photo change sans mouvement
          // Vidéo à l'arrêt : pas en économie de données ni en connexion lente (comme les autres scènes)
          const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
          const video = !connection?.saveData && !/^(slow-2g|2g|3g)$/.test(connection?.effectiveType ?? "");
          if (!cancelled) cleanup = initTournee(section, { slide: tier === "full", video });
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
      id="tournee"
      aria-labelledby="titre-tournee"
      data-calm={isStatic ? "" : undefined}
      className="ink-dark relative overflow-x-clip bg-asphalt"
    >
      {children}
    </section>
  );
}
