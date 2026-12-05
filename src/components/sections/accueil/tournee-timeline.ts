// Logique d'animation de la scène 4 (chargée à la demande par TourneeAnimator, avec DrawSVG et MotionPath).
//  - une seule timeline scrubée sur la progression du conteneur (la scène est sticky en CSS, pas d'épinglage JS) ;
//  - une étape par commune : le tracé néon se dessine (DrawSVG) et le marqueur roule (MotionPath) jusqu'à la
//    station, qui s'allume ; la carte photo avance comme une pellicule (ancienne à gauche, nouvelle depuis la
//    droite, lignes de vitesse), le nom et la phrase changent en même temps ;
//  - la position de chaque station sur le tracé est trouvée par échantillonnage (getPointAtLength) ;
//  - le bandeau « Prochain arrêt » change au départ vers la station (opacité de lignes superposées).
// Seule exception à « transform et opacity » : stroke-dashoffset (DrawSVG) sur ce seul tracé.
import { gsap, ScrollTrigger } from "@/lib/gsap";

const SAMPLES = 400;
/** Part de chaque étape passée à rouler (le reste : arrêt avec la carte). */
const TRAVEL = 0.4;
const START = 0.0005;
/** Durée du défilement d'une photo à l'autre (en étapes). */
const SLIDE = 0.3;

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

export function initTournee(section: HTMLElement, { slide }: { slide: boolean }): () => void {
  const one = <T extends Element>(name: string) => section.querySelector<T>(`[data-anim="${name}"]`);
  const many = <T extends Element>(name: string) => gsap.utils.toArray<T>(`[data-anim="${name}"]`, section);

  const track = one<HTMLElement>("track");
  const route = one<SVGPathElement>("route");
  const marker = one<SVGGElement>("marker");
  const markerPos = one<SVGGElement>("marker-pos");
  const stations = many<SVGCircleElement>("station");
  const banners = many<HTMLElement>("banner"); // une ligne par station, puis la ligne « Terminus »
  const photos = many<HTMLElement>("commune-photo");
  const captions = many<HTMLElement>("commune-caption");
  const speedLines = one<HTMLElement>("speed-lines");
  const firstBanner = banners[0];
  const terminus = banners[banners.length - 1];
  if (!track || !route || !marker || !markerPos || stations.length === 0 || !firstBanner || !terminus) {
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

        // Pellicule : la première photo en place, les autres hors champ à droite
        gsap.set(photos, { x: 0, xPercent: (i: number) => (i === 0 ? 0 : 100) });

        // Chargement différé : la photo en cours et la suivante sont demandées en avance
        const preload = (progress: number) => {
          const current = Math.floor(progress * stations.length);
          photos.slice(0, current + 2).forEach((photo) => {
            const image = photo.querySelector("img");
            if (image && image.loading !== "eager") image.loading = "eager";
          });
        };

        // Une unité de temps par commune : trajet jusqu'à la station, puis arrêt avec la carte
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: track,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.5,
            invalidateOnRefresh: true,
            onUpdate: (self) => preload(self.progress),
          },
        });
        tl.set(firstBanner, { opacity: 1 }, 0);

        stations.forEach((station, index) => {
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

          const photo = photos[index];
          const previousPhoto = photos[index - 1];
          const caption = captions[index];
          const previousCaption = captions[index - 1];
          if (!photo || !previousPhoto || !caption || !previousCaption) return;

          // La photo change à l'arrivée à la station, le nom et la phrase au même instant
          const from = index - SLIDE / 2;
          if (!slide) {
            tl.set(previousPhoto, { xPercent: -100 }, index);
            tl.set(photo, { xPercent: 0 }, index);
          } else {
            const move = { duration: SLIDE, ease: "power2.inOut", immediateRender: false };
            tl.fromTo(previousPhoto, { xPercent: 0 }, { xPercent: -100, ...move }, from);
            tl.fromTo(photo, { xPercent: 100 }, { xPercent: 0, ...move }, from);
            if (speedLines) {
              const half = { duration: SLIDE / 2, immediateRender: false };
              tl.fromTo(speedLines, { autoAlpha: 0, xPercent: 40 }, { autoAlpha: 0.8, xPercent: 0, ...half }, from);
              tl.fromTo(speedLines, { autoAlpha: 0.8, xPercent: 0 }, { autoAlpha: 0, xPercent: -40, ...half }, index);
            }
          }
          tl.set(previousCaption, { autoAlpha: 0 }, index);
          tl.set(caption, { autoAlpha: 1 }, index);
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
