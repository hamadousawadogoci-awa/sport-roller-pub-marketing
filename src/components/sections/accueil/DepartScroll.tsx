"use client";

// Scène 1 (le balisage vient de SceneDepart, rendu côté serveur) : effet au défilement sans épinglage
// (la roue sort à droite, le bloc texte remonte et s'estompe) et défilement doux du lien « suivez la course ».
import { useEffect, useRef } from "react";
import { getDeviceTier } from "@/lib/device-tier";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { scrollToTarget } from "@/lib/lenis";

export default function DepartScroll({ children }: { children: React.ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);

  // Le lien « suivez la course » défile en douceur (Lenis) au lieu de sauter
  useEffect(() => {
    const link = sectionRef.current?.querySelector<HTMLAnchorElement>('[data-anim="anchor-link"]');
    if (!link) return;
    const onClick = (event: MouseEvent) => {
      const target = document.querySelector<HTMLElement>(link.hash);
      if (!target) return;
      event.preventDefault();
      scrollToTarget(target, { offset: -64 });
    };
    link.addEventListener("click", onClick);
    return () => link.removeEventListener("click", onClick);
  }, []);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const q = (selector: string) => section.querySelector<HTMLElement>(selector);
      const text = q('[data-anim="text"]');
      const wheelSlide = q('[data-anim="wheel-slide"]');
      const wheelSpin = q('[data-anim="wheel-spin"]');
      if (!text || !wheelSlide || !wheelSpin) return;

      const mm = gsap.matchMedia();
      let cancelled = false;

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Niveau static : roue fixe, aucun effet au défilement
        if (getDeviceTier() === "static") return;

        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: section, start: "top top", end: "bottom top", scrub: 0.5 },
          })
          .to(text, { yPercent: -15, opacity: 0.6 }, 0)
          .to(wheelSlide, { xPercent: 150 }, 0)
          .to(wheelSpin, { rotation: "+=360" }, 0)
          // Parallaxe très légère du fond dessiné (transform seulement, même timeline)
          .to(q('[data-anim="hero-backdrop"]'), { yPercent: 8 }, 0);

        void document.fonts.ready.then(() => {
          if (!cancelled) ScrollTrigger.refresh();
        });
      });

      return () => {
        cancelled = true;
        mm.revert();
      };
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      id="depart"
      aria-labelledby="titre-accueil"
      className="relative scroll-mt-16 overflow-x-clip"
    >
      {children}
    </section>
  );
}
