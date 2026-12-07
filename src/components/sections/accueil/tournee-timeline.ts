// Logique d'animation de la scène 4 (chargée à la demande par TourneeAnimator, avec DrawSVG et MotionPath).
//  - une seule timeline scrubée sur la progression du conteneur (la scène est sticky en CSS, pas d'épinglage JS) ;
//  - une étape par commune : le tracé néon se dessine (DrawSVG) et le marqueur roule (MotionPath) jusqu'à la
//    station, qui s'allume ; la carte photo avance comme une pellicule (ancienne à gauche, nouvelle depuis la
//    droite, lignes de vitesse), le nom et la phrase changent en même temps ;
//  - la position de chaque station sur le tracé est trouvée par échantillonnage (getPointAtLength) ;
//  - le bandeau « Prochain arrêt » change au départ vers la station (opacité de lignes superposées) ;
//  - parcours immersif : c'est la carte elle-même qui bouge. ENTRÉE : on arrive zoomé sur Songon (depuis plus haut,
//    de biais) ; la caméra suit ensuite le marqueur de commune en commune (zoom fixe, translation) ; SORTIE : elle
//    recule pour montrer toute la ville. Zoom/translation sur un conteneur dédié, rogné à la colonne de la carte ;
//  - à l'arrêt du défilement, la vidéo de la commune active se lance (muette), et se coupe dès que ça rebouge.
// Seule exception à « transform et opacity » : stroke-dashoffset (DrawSVG) sur ce seul tracé.
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { MAP_HEIGHT, MAP_WIDTH } from "@/content/carte-abidjan";

const SAMPLES = 400;
/** Part de chaque étape passée à rouler (le reste : arrêt avec la carte). */
const TRAVEL = 0.4;
const START = 0.0005;
/** Durée du défilement d'une photo à l'autre (en étapes). */
const SLIDE = 0.3;
/** Durée (en étapes) de l'entrée sur Songon, et du recul final sur toute la ville. */
const ENTRY = 1.5;
const OUT = 1.5;
/** Zoom de la caméra sur le marqueur (plan entier = 1). */
const ZOOM = 2.1;
const ZOOM_SMALL = 2;
/** Délai sans défilement avant de lancer la vidéo (un peu plus que le lissage du scrub). */
const STOP_DELAY_MS = 650;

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

export function initTournee(section: HTMLElement, { slide, video }: { slide: boolean; video: boolean }): () => void {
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
  const mapWrap = one<HTMLElement>("map-wrap");
  const mapCard = one<HTMLElement>("map-card");
  const introText = one<HTMLElement>("intro-text");
  const videos = many<HTMLVideoElement>("commune-video");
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

        // Une unité de temps par commune : trajet jusqu'à la station, puis arrêt avec la carte (timeline imbriquée)
        const n = stations.length;
        const tl = gsap.timeline({ defaults: { ease: "none" } });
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

        // ----- Timeline principale : entrée sur Songon, étapes (la caméra suit le marqueur), sortie sur toute la ville -----
        let stopTimer: ReturnType<typeof setTimeout> | undefined;
        let playing: HTMLVideoElement | null = null;

        // Caméra : c'est la carte elle-même qui bouge. Zoom centré sur le marqueur, qui roule de commune en commune.
        const routeLength = route.getTotalLength();
        const small = () => window.innerWidth < 768;
        const view = { s: 1, blend: 1, tilt: 0, o: 1 };
        let box = { w: 1, h: 1, k: 1 };
        const measure = () => {
          if (!mapWrap) return;
          const w = mapWrap.offsetWidth;
          const h = mapWrap.offsetHeight;
          box = { w, h, k: Math.min(w / MAP_WIDTH, h / MAP_HEIGHT) }; // le plan est contenu (meet) et centré
        };
        const applyCamera = () => {
          if (!mapWrap) return;
          const point = route.getPointAtLength(travel.progress() * routeLength);
          const dx = (point.x - MAP_WIDTH / 2) * box.k; // position du marqueur par rapport au centre de la vue
          const dy = (point.y - MAP_HEIGHT / 2) * box.k;
          gsap.set(mapWrap, {
            scale: view.s,
            x: -dx * view.s * view.blend,
            y: -dy * view.s * view.blend,
            rotationX: view.tilt,
            opacity: view.o,
          });
        };

        const halt = () => {
          if (!playing) return;
          playing.style.opacity = "0";
          playing.pause();
          playing = null;
        };
        const maybePlay = () => {
          if (!video || document.hidden) return;
          // Le lissage du défilement (scrub) n'a pas fini de rattraper la position : on réessaie un peu plus tard
          const smoothing = master.scrollTrigger?.getTween();
          if (smoothing && smoothing.progress() < 1) {
            stopTimer = setTimeout(maybePlay, 150);
            return;
          }
          const t = master.time() - ENTRY;
          if (t < 0 || t >= n) return;
          const frac = t - Math.floor(t);
          // La photo n'est en place qu'entre deux changements : pas de vidéo pendant le trajet ni le glissement
          if (frac < SLIDE / 2 + 0.03 || frac > 1 - TRAVEL - 0.03) return;
          const clip = videos[Math.floor(t)];
          if (!clip || clip === playing) return;
          halt();
          if (!clip.getAttribute("src")) clip.src = clip.dataset.src ?? "";
          clip.muted = true; // iOS : lecture automatique seulement muette et en ligne
          clip.defaultMuted = true;
          clip.playsInline = true;
          void clip
            .play()
            .then(() => {
              if (playing === clip) clip.style.opacity = "1";
            })
            .catch(() => undefined);
          playing = clip;
        };

        const master = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: track,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.5,
            invalidateOnRefresh: true,
            onUpdate: () => {
              preload(Math.max(0, master.time() - ENTRY) / n);
              halt();
              clearTimeout(stopTimer);
              stopTimer = setTimeout(maybePlay, STOP_DELAY_MS);
            },
          },
          onUpdate: applyCamera,
        });

        const zoom = small() ? ZOOM_SMALL : ZOOM;
        if (mapWrap) {
          measure();
          ScrollTrigger.addEventListener("refresh", measure);
          gsap.set(mapWrap, { transformPerspective: 900, transformOrigin: "50% 50%" });
          Object.assign(view, { s: zoom * 1.7, blend: 1, tilt: 35, o: 0 });
          // Entrée : on arrive sur Songon, depuis plus haut et de biais, et on s'y pose
          master.to(view, { s: zoom, tilt: 0, o: 1, duration: ENTRY, ease: "power2.out" }, 0);
        }
        const entering = [introText, mapCard].filter((el): el is HTMLElement => !!el);
        if (entering.length > 0) {
          master.fromTo(entering, { opacity: 0 }, { opacity: 1, duration: ENTRY * 0.5, immediateRender: true }, ENTRY * 0.5);
        }
        master.add(tl, ENTRY);
        // Sortie : après le terminus, la caméra recule pour montrer toute la ville
        if (mapWrap) master.to(view, { s: 1, blend: 0, duration: OUT, ease: "power2.inOut" }, ENTRY + n);
        master.set({}, {}, ENTRY + n + OUT);
        applyCamera();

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
          clearTimeout(stopTimer);
          halt();
          ScrollTrigger.removeEventListener("refresh", measure);
          if (mapWrap) gsap.set(mapWrap, { clearProps: "transform,opacity" });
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
