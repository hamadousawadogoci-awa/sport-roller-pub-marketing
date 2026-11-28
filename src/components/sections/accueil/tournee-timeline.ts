// Logique d'animation de la scène 4 (chargée à la demande par TourneeAnimator, avec DrawSVG et MotionPath).
//  - une seule timeline scrubée sur la progression du conteneur (la scène est sticky en CSS, pas d'épinglage JS) ;
//  - une étape par commune : le tracé néon se dessine (DrawSVG) et le marqueur roule (MotionPath) jusqu'à la
//    station, qui s'allume ; sa carte photo sort du point, puis laisse la place à la suivante ;
//  - la position de chaque station sur le tracé est trouvée par échantillonnage (getPointAtLength) ;
//  - le bandeau « Prochain arrêt » change au départ vers la station (opacité de lignes superposées).
// Seule exception à « transform et opacity » : stroke-dashoffset (DrawSVG) sur ce seul tracé.
import { gsap, ScrollTrigger } from "@/lib/gsap";

const SAMPLES = 400;
/** Part de chaque étape passée à rouler (le reste : arrêt avec la carte). */
const TRAVEL = 0.4;
const START = 0.0005;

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
  const cardZone = one<HTMLElement>("cards");
  const cards = many<HTMLElement>("commune-card");
  const firstBanner = banners[0];
  const terminus = banners[banners.length - 1];
  if (!track || !route || !marker || !markerPos || !cardZone || stations.length === 0 || !firstBanner || !terminus) {
    return () => {};
  }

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

        // État de départ : tracé vide, stations éteintes, marqueur au début du tracé
        const savedTransform = markerPos.getAttribute("transform");
        markerPos.removeAttribute("transform");
        restoreMarker = () => {
          if (savedTransform) markerPos.setAttribute("transform", savedTransform);
        };
        gsap.set(route, { drawSVG: "0% 0%" });
        gsap.set(stations, { opacity: 0, transformOrigin: "50% 50%" });
        gsap.set(banners, { opacity: 0 });

        // Trajet complet (tracé + marqueur), en pause : la timeline principale ne pilote que sa progression
        const travel = gsap
          .timeline({ paused: true, defaults: { ease: "none", duration: 1 } })
          .to(route, { drawSVG: "0% 100%" }, 0)
          .to(
            marker,
            {
              immediateRender: true,
              motionPath: { path: route, align: route, alignOrigin: [0.5, 0.5], autoRotate: false },
            },
            0,
          );

        // Poser tracé et marqueur au départ : à exactement 0, le marqueur reviendrait à son origine (coin du plan)
        travel.progress(START);

        // Écart entre la station et le centre de la zone des cartes : point de départ de chaque carte
        const offset = (station: Element, axis: "x" | "y") => {
          const from = station.getBoundingClientRect();
          const to = cardZone.getBoundingClientRect();
          return axis === "x"
            ? from.left + from.width / 2 - (to.left + to.width / 2)
            : from.top + from.height / 2 - (to.top + to.height / 2);
        };

        // Une unité de temps par commune : trajet jusqu'à la station, puis arrêt avec la carte
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: track, start: "top top", end: "bottom bottom", scrub: 0.5, invalidateOnRefresh: true },
        });
        tl.set(firstBanner, { opacity: 1 }, 0);

        stations.forEach((station, index) => {
          const card = cards[index];
          const banner = banners[index];
          const fraction = fractions[index] ?? 1;
          const departure = index - TRAVEL;

          if (index > 0) {
            tl.fromTo(
              travel,
              { progress: Math.max(START, fractions[index - 1] ?? 0) },
              { progress: fraction, duration: TRAVEL, ease: "power1.inOut", immediateRender: false },
              departure,
            );
            // « Prochain arrêt » change au départ vers la station
            const previous = banners[index - 1];
            if (previous) tl.set(previous, { opacity: 0 }, departure);
            if (banner) tl.set(banner, { opacity: 1 }, departure);
          }

          tl.fromTo(
            station,
            { opacity: 0, scale: 0.6 },
            { opacity: 1, scale: 1, duration: 0.15, ease: "back.out(2)" },
            index,
          );

          if (!card) return;
          // La carte sort de la station : zoom + glissement
          tl.fromTo(
            card,
            { x: () => offset(station, "x"), y: () => offset(station, "y"), scale: 0.08, autoAlpha: 0 },
            { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: 0.35, ease: "power2.out" },
            index,
          );
          // Elle s'efface juste avant l'arrivée de la suivante (la dernière reste)
          if (index < stations.length - 1) {
            // fromTo : état de départ explicite, pour un retour en arrière fidèle même après un recalcul
            tl.fromTo(
              card,
              { autoAlpha: 1, y: 0 },
              { autoAlpha: 0, y: -16, duration: 0.15, immediateRender: false },
              index + 0.85,
            );
          }
        });

        // Arrivée : « Terminus : toute la ville », puis la section se libère
        const lastBanner = banners[stations.length - 1];
        if (lastBanner) tl.set(lastBanner, { opacity: 0 }, stations.length - TRAVEL);
        tl.set(terminus, { opacity: 1 }, stations.length - TRAVEL);
        tl.set({}, {}, stations.length);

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
