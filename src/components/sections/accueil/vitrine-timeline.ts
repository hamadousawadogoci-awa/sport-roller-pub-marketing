// Logique d'animation de la scène 7 (chargée à la demande par VitrineAnimator).
//  - Ordinateur : la scène est sticky en CSS dans un conteneur de 200svh ; la rotation du roller (0 à 2π) est
//    scrubée sur la progression de ce conteneur.
//  - Mobile et écran bas : pas d'épinglage ; la rotation (0 à 1,5π) est scrubée du moment où la scène entre
//    par le bas jusqu'à ce qu'elle sorte par le haut.
//  - La rotation est portée par un élément invisible (« roller-driver », en degrés) que la scène 3D lit ;
//    la timeline ne touche jamais au canvas.
//  - Niveau lite : parallaxe au défilement et flottement léger du roller SVG (5 s au plus, relancé à chaque
//    retour à l'écran, arrêté hors écran).
// transform et opacity seulement. Mouvement réduit : rien n'est animé (composition fixe).
import { gsap, ScrollTrigger } from "@/lib/gsap";
import type { DeviceTier } from "@/lib/device-tier";

const CONDITIONS = {
  desktop: "(prefers-reduced-motion: no-preference) and (min-width: 768px) and (min-height: 600px)",
  compact:
    "(prefers-reduced-motion: no-preference) and (max-width: 767px), (prefers-reduced-motion: no-preference) and (max-height: 599px)",
};

export function initVitrine(section: HTMLElement, tier: DeviceTier): () => void {
  const one = <T extends Element>(name: string) => section.querySelector<T>(`[data-anim="${name}"]`);
  const track = one<HTMLElement>("track");
  const driver = one<HTMLElement>("roller-driver");
  const parallax = one<HTMLElement>("roller-parallax");
  const float = one<HTMLElement>("roller-float");

  const mm = gsap.matchMedia();

  mm.add(CONDITIONS, (context) => {
    const isDesktop = Boolean(context.conditions?.desktop);

    // Rotation du roller (lue par la scène 3D)
    if (driver && tier === "full") {
      gsap.set(driver, { rotation: 0 });
      gsap
        .timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: isDesktop && track ? track : section,
            start: isDesktop ? "top top" : "top bottom",
            end: isDesktop ? "bottom bottom" : "bottom top",
            scrub: 1,
            invalidateOnRefresh: true,
          },
        })
        .to(driver, { rotation: isDesktop ? 360 : 270, duration: 1 });
    }

    // Roller SVG en lite : parallaxe + flottement léger
    if (tier === "lite") {
      if (parallax) {
        gsap.fromTo(
          parallax,
          { y: 20 },
          { y: -20, ease: "none", scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true } },
        );
      }
      if (float) {
        const bob = gsap.to(float, { y: -8, duration: 1.25, ease: "sine.inOut", yoyo: true, repeat: 3, paused: true });
        ScrollTrigger.create({
          trigger: section,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => (self.isActive ? bob.restart() : bob.pause()),
        });
      }
    }

    // Contenu : apparition par lots, une seule fois
    const items = gsap.utils.toArray<HTMLElement>('[data-anim="reveal"]', section);
    gsap.set(items, { opacity: 0, y: 20 });
    ScrollTrigger.batch(items, {
      start: "top 85%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.6, stagger: 0.08, ease: "power2.out" }),
    });

    return () => {
      gsap.set(items, { clearProps: "opacity,transform" });
    };
  });

  ScrollTrigger.refresh();
  return () => mm.revert();
}
