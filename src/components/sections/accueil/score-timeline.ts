// Logique d'animation de la scène 5 : à l'arrivée de la scène (une seule fois, à la minuterie, sans scrub ni
// épinglage), les colonnes de chiffres roulent de 0 jusqu'à leur valeur, de droite à gauche. transform et opacity seulement.
import { gsap, ScrollTrigger } from "@/lib/gsap";

export function initScore(section: HTMLElement): () => void {
  const mm = gsap.matchMedia();

  // Mouvement réduit : valeurs finales fixes (déjà en place côté serveur)
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const reels = gsap.utils.toArray<HTMLElement>('[data-anim="reel"]', section).reverse(); // droite → gauche
    const glow = section.querySelector<HTMLElement>('[data-anim="glow"]');
    if (reels.length === 0) return;

    // Le tableau est éteint (colonnes à 0) tant qu'il n'est pas à l'écran
    gsap.set(reels, { yPercent: 0, y: 0 });
    reels.forEach((reel) => (reel.style.transform = ""));
    if (glow) gsap.set(glow, { opacity: 0 });

    const play = () => {
      const tl = gsap.timeline();
      if (glow) {
        tl.to(glow, { keyframes: { opacity: [0, 0.8, 0.2, 1, 0.5, 1] }, duration: 0.5, ease: "none" }, 0);
      }
      tl.to(
        reels,
        {
          yPercent: (_i, el: HTMLElement) => -(10 + Number(el.dataset.digit)) * 5,
          duration: 1.6,
          ease: "power2.out",
          stagger: 0.06,
        },
        0.1,
      );
    };

    const trigger = ScrollTrigger.create({ trigger: section, start: "top 70%", once: true, onEnter: play });
    return () => trigger.kill();
  });

  ScrollTrigger.refresh();
  return () => mm.revert();
}
