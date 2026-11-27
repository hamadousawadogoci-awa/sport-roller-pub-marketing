// Logique d'animation de la scène 2 (chargée à la demande par GlisseAnimator).
//  - une timeline scrubée (ScrollTrigger lit la progression du conteneur, sans pin : la scène est sticky en CSS) ;
//  - la vitesse réelle du défilement (getVelocity, bornée) pilote, via quickTo, l'inclinaison des lignes de vitesse
//    et du rolleur ; tout retombe à 0 à l'arrêt, et le rolleur se redresse en remontant (comme au freinage) ;
//  - uniquement transform et opacity ; will-change seulement quand la scène est à l'écran ; boucle = gsap.ticker.
import { gsap, ScrollTrigger } from "@/lib/gsap";

const MAX_VELOCITY = 2000; // px/s au-delà desquels l'effet est au maximum
const MAX_SKEW = 12; // degrés
const MAX_LEAN = 8; // degrés
// Progression (0 à 1) à laquelle chaque message est imprimé : au moment où son panneau passe au centre
const MESSAGE_AT = { mobile: [0.2, 0.5, 0.8], desktop: [0.1, 0.5, 0.9] } as const;

export function initGlisse(section: HTMLElement): () => void {
  const one = (name: string) => section.querySelector<HTMLElement>(`[data-anim="${name}"]`);
  const many = (name: string) => gsap.utils.toArray<HTMLElement>(`[data-anim="${name}"]`, section);

  const videoLayer = one("video-layer");
  const skyline = one("skyline");
  const furniture = one("furniture");
  const road = one("road");
  const skater = one("skater");
  const lean = one("lean");
  const lines = one("speed-lines");
  const wheels = many("wheel");
  const captions = many("caption");
  if (!videoLayer || !furniture || !road || !skater || !lean || !lines) return () => {};

  const layers = [videoLayer, skyline, furniture, road, skater].filter((el): el is HTMLElement => el !== null);
  const mm = gsap.matchMedia();

  mm.add(
    { isMobile: "(max-width: 767px)", isDesktop: "(min-width: 768px)", reduce: "(prefers-reduced-motion: reduce)" },
    (ctx) => {
      const { isMobile, reduce } = ctx.conditions ?? {};
      if (reduce) return; // composition fixe, gérée en CSS

      // ----- Progression : parallaxe, rolleur, roues, messages -----
      const tl = gsap.timeline({
        defaults: { ease: "none", duration: 1 },
        scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: 1, invalidateOnRefresh: true },
      });
      tl.to(videoLayer, { xPercent: -5 }, 0)
        .to(furniture, { xPercent: -45 }, 0)
        // Chaussée : calque de 400 % de la scène, décalé de 50 % de sa largeur = 2 scènes (la plus rapide)
        .to(road, { xPercent: -50 }, 0)
        // Le rolleur parcourt l'écran ; sur mobile il s'arrête avant le bouton pause (coin bas droit)
        .fromTo(
          skater,
          { xPercent: 0 },
          {
            xPercent: () => ((section.clientWidth * (isMobile ? 0.8 : 0.92) - skater.offsetLeft - skater.offsetWidth) / skater.offsetWidth) * 100,
          },
          0,
        )
        .fromTo(wheels, { rotation: 0, transformOrigin: "50% 50%" }, { rotation: 1800 }, 0);
      if (skyline) tl.to(skyline, { xPercent: -15 }, 0);

      // Les messages s'impriment au passage de leur panneau (opacity + y), les deux premiers s'effacent ensuite
      const times = isMobile ? MESSAGE_AT.mobile : MESSAGE_AT.desktop;
      captions.forEach((caption) => {
        const index = Number(caption.dataset.msg ?? 0);
        const at = times[index] ?? 0.5;
        tl.fromTo(caption, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.08 }, Math.max(0, at - 0.09));
        if (index < times.length - 1) tl.to(caption, { opacity: 0, y: -8, duration: 0.08 }, at + 0.17);
      });

      // ----- Vitesse du défilement : lignes de vitesse et inclinaison du rolleur -----
      gsap.set(lean, { transformOrigin: "50% 100%" });
      gsap.set(lines, { opacity: 0, scaleX: 0, skewX: 0, transformOrigin: "100% 50%" });
      const quick = { duration: 0.3, ease: "power3.out" };
      const setSkew = gsap.quickTo(lines, "skewX", quick);
      const setScale = gsap.quickTo(lines, "scaleX", quick);
      const setOpacity = gsap.quickTo(lines, "opacity", quick);
      const setLean = gsap.quickTo(lean, "rotation", quick);

      let lastNormalized = 0;
      const applySpeed = (normalized: number) => {
        const amount = Math.abs(normalized);
        setSkew(-normalized * MAX_SKEW);
        setScale(amount);
        setOpacity(amount * 0.9);
        setLean(normalized > 0 ? normalized * MAX_LEAN : 0); // se penche en avançant, se redresse en freinant
      };

      const drive = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        onToggle: (self) => {
          if (self.isActive) {
            gsap.ticker.add(follow);
          } else {
            gsap.ticker.remove(follow);
            lastNormalized = 0;
            applySpeed(0);
          }
        },
      });
      function follow() {
        const normalized = gsap.utils.clamp(-1, 1, drive.getVelocity() / MAX_VELOCITY);
        if (Math.abs(normalized - lastNormalized) < 0.01) return;
        lastNormalized = normalized;
        applySpeed(normalized);
      }

      // will-change seulement tant que la scène est à l'écran
      const visibility = ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          layers.forEach((el) => {
            el.style.willChange = self.isActive ? "transform" : "";
          });
        },
      });

      return () => {
        gsap.ticker.remove(follow);
        drive.kill();
        visibility.kill();
        layers.forEach((el) => {
          el.style.willChange = "";
        });
      };
    },
  );

  // Les déclencheurs sont créés après coup, dans le désordre : on remet l'ensemble en ordre
  ScrollTrigger.sort();
  ScrollTrigger.refresh();

  return () => mm.revert();
}
