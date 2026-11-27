// Logique d'animation de la scène 8 : sans épinglage, scrub 0.6. Le damier arrive (xPercent), le rolleur avance (x).
// Au franchissement (progression 0,8) : flash (opacity) et gerbe de flyers GSAP, une seule fois, sans physique.
// transform et opacity seulement. Mouvement réduit : damier fixe, ni flash ni gerbe (état CSS par défaut).
import { gsap, ScrollTrigger } from "@/lib/gsap";

export function initArrivee(section: HTMLElement): () => void {
  const one = <T extends Element>(name: string) => section.querySelector<T>(`[data-anim="${name}"]`);
  const line = one<HTMLElement>("line");
  const skater = one<HTMLElement>("skater");
  const flash = one<HTMLElement>("flash");
  const flyers = gsap.utils.toArray<HTMLElement>('[data-anim="burst"]', section);
  if (!line || !skater) return () => {};

  const mm = gsap.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const small = window.matchMedia("(max-width: 767px)").matches;
    const burst = small ? flyers.slice(0, 5) : flyers;
    gsap.set(line, { xPercent: 60 });
    gsap.set(skater, { x: "-60vw" });
    gsap.set(flyers, { opacity: 0 });
    if (flash) gsap.set(flash, { opacity: 0 });

    let fired = false;
    const fire = () => {
      if (fired) return;
      fired = true;
      if (flash) gsap.fromTo(flash, { opacity: 0 }, { opacity: 0.15, duration: 0.12, yoyo: true, repeat: 1 });
      burst.forEach((el, i) => {
        const angle = -Math.PI / 2 + ((i / burst.length) - 0.5) * 2.2;
        const dist = 90 + Math.random() * 80;
        gsap.fromTo(
          el,
          { x: 0, y: 0, opacity: 1, rotation: 0, scale: 0.6 },
          { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist + 120, opacity: 0, rotation: (i % 2 ? 1 : -1) * 180, scale: 1, duration: 1.4, ease: "power2.out" },
        );
      });
    };

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: section,
        start: "top 80%",
        end: "top 30%",
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (self.progress >= 0.8) fire();
        },
      },
    });
    tl.to(line, { xPercent: 0, duration: 1 }, 0).to(skater, { x: "10vw", duration: 1 }, 0);

    return () => gsap.set([line, skater, flash, ...flyers], { clearProps: "all" });
  });

  ScrollTrigger.refresh();
  return () => mm.revert();
}
