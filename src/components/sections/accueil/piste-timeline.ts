// Logique d'animation de la scène 6 : changement de voie scrubé sur la progression du conteneur
// (la scène est sticky en CSS). La couche « rue » glisse vers la gauche, la couche « terrain » arrive par la droite,
// le titre passe au centre. transform et opacity seulement. Puis le contenu apparaît par lots (une seule fois).
// Mouvement réduit ou écran bas : composition fixe, terrain visible, contenu déjà affiché.
import { gsap, ScrollTrigger } from "@/lib/gsap";

export function initPiste(section: HTMLElement): () => void {
  const one = <T extends Element>(name: string) => section.querySelector<T>(`[data-anim="${name}"]`);
  const track = one<HTMLElement>("track");
  const street = one<HTMLElement>("street");
  const field = one<HTMLElement>("field");
  const title = one<HTMLElement>("title");
  const tint = one<HTMLElement>("tint");
  if (!track || !street || !field || !title) return () => {};

  const mm = gsap.matchMedia();

  mm.add("(prefers-reduced-motion: no-preference) and (min-height: 600px)", () => {
    gsap.set(street, { left: 0, xPercent: 0 }); // repos CSS : hors champ à gauche
    gsap.set(field, { xPercent: 100 });
    gsap.set(title, { opacity: 0, scale: 0.8 });
    if (tint) gsap.set(tint, { opacity: 0 });

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: track, start: "top top", end: "bottom bottom", scrub: 0.8, invalidateOnRefresh: true },
    });
    tl.to(street, { xPercent: -100, duration: 1 }, 0)
      .to(field, { xPercent: 0, duration: 1 }, 0)
      .to(title, { opacity: 1, scale: 1, duration: 0.35 }, 0.3)
      .to(title, { opacity: 0, scale: 1.15, duration: 0.25 }, 0.8);
    if (tint) tl.to(tint, { opacity: 1, duration: 0.5 }, 0.25);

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
