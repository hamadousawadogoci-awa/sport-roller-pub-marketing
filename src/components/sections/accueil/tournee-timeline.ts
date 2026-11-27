// Logique d'animation de la scène 4 (chargée à la demande par TourneeAnimator, avec DrawSVG et MotionPath).
//  - une seule timeline scrubée sur la progression du conteneur (la scène est sticky en CSS, pas d'épinglage JS) ;
//  - le tracé néon se dessine (DrawSVG) pendant que le marqueur le parcourt (MotionPath), même durée, même courbe ;
//  - chaque station s'allume quand le marqueur la dépasse : la fraction de passage est calculée en échantillonnant
//    le tracé (getPointAtLength), puis l'opacité d'un cercle néon dupliqué est animée à cet instant ;
//  - le bandeau « Prochain arrêt » change d'étape au même moment (opacité de lignes superposées).
// Seule exception à « transform et opacity » : stroke-dashoffset (DrawSVG) sur ce seul tracé.
import { gsap, ScrollTrigger } from "@/lib/gsap";

const SAMPLES = 400;

/** Fraction (0 à 1) du tracé à laquelle passe chaque station, dans l'ordre (recherche toujours vers l'avant). */
function stationFractions(route: SVGPathElement, stations: SVGCircleElement[]): number[] {
  const total = route.getTotalLength();
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => route.getPointAtLength((i / SAMPLES) * total));
  let from = 0;
  return stations.map((circle) => {
    const cx = Number(circle.getAttribute("cx"));
    const cy = Number(circle.getAttribute("cy"));
    let best = from;
    let bestDistance = Infinity;
    for (let i = from; i <= SAMPLES; i++) {
      const point = points[i];
      if (!point) continue;
      const distance = (point.x - cx) ** 2 + (point.y - cy) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    from = best;
    return best / SAMPLES;
  });
}

export function initTournee(section: HTMLElement): () => void {
  const one = <T extends Element>(name: string) => section.querySelector<T>(`[data-anim="${name}"]`);
  const many = <T extends Element>(name: string) => gsap.utils.toArray<T>(`[data-anim="${name}"]`, section);

  const track = one<HTMLElement>("track");
  const route = one<SVGPathElement>("route");
  const marker = one<SVGGElement>("marker");
  const markerPos = one<SVGGElement>("marker-pos");
  const stations = many<SVGCircleElement>("station");
  const banners = many<HTMLElement>("banner"); // une ligne par station, puis la ligne « Terminus »
  const firstBanner = banners[0];
  const terminus = banners[banners.length - 1];
  if (!track || !route || !marker || !markerPos || stations.length === 0 || !firstBanner || !terminus) return () => {};

  const mm = gsap.matchMedia();
  let cancelled = false;
  let restoreMarker: (() => void) | undefined;

  // Plugins chargés avec la scène (jamais dans le JS initial)
  void Promise.all([import("gsap/DrawSVGPlugin"), import("gsap/MotionPathPlugin")]).then(
    ([{ DrawSVGPlugin }, { MotionPathPlugin }]) => {
      if (cancelled) return;
      gsap.registerPlugin(DrawSVGPlugin, MotionPathPlugin);

      // Mouvement réduit ou écran bas : composition fixe, tout est déjà dessiné en CSS/HTML (rien à animer)
      mm.add("(prefers-reduced-motion: no-preference) and (min-height: 600px)", () => {

        const fractions = stationFractions(route, stations);

        // État de départ : tracé vide, stations éteintes, marqueur au début du tracé, 1re ligne du bandeau
        const savedTransform = markerPos.getAttribute("transform");
        markerPos.removeAttribute("transform");
        restoreMarker = () => {
          if (savedTransform) markerPos.setAttribute("transform", savedTransform);
        };
        gsap.set(route, { drawSVG: "0% 0%" });
        gsap.set(stations, { opacity: 0, transformOrigin: "50% 50%" });
        gsap.set(banners, { opacity: 0 });
        gsap.set(firstBanner, { opacity: 1 });

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: track, start: "top top", end: "bottom bottom", scrub: 1, invalidateOnRefresh: true },
        });
        tl.to(route, { drawSVG: "0% 100%", duration: 1 }, 0).to(
          marker,
          {
            duration: 1,
            immediateRender: true,
            motionPath: { path: route, align: route, alignOrigin: [0.5, 0.5], autoRotate: false },
          },
          0,
        );

        // Stations et bandeau : à chaque passage, la station s'allume et la ligne suivante prend la place
        fractions.forEach((fraction, index) => {
          const station = stations[index];
          if (!station) return;
          tl.fromTo(
            station,
            { opacity: 0, scale: 0.6 },
            { opacity: 1, scale: 1, duration: 0.03, ease: "back.out(2)" },
            Math.max(0, fraction - 0.01),
          );
          // Ligne « Prochain arrêt : X » visible entre le passage précédent et celui-ci
          const banner = banners[index];
          const previous = fractions[index - 1];
          if (banner && previous !== undefined) tl.set(banner, { opacity: 1 }, previous);
          if (banner) tl.set(banner, { opacity: 0 }, fraction);
        });
        // Arrivée : « Terminus : toute la ville »
        tl.set(terminus, { opacity: 1 }, fractions[fractions.length - 1] ?? 1);

        // will-change seulement tant que la scène est à l'écran
        const visibility = ScrollTrigger.create({
          trigger: section,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => {
            marker.style.willChange = self.isActive ? "transform" : "";
          },
        });

        return () => {
          visibility.kill();
          marker.style.willChange = "";
          restoreMarker?.();
        };
      });

      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    },
  );

  return () => {
    cancelled = true;
    mm.revert();
    restoreMarker?.();
  };
}
