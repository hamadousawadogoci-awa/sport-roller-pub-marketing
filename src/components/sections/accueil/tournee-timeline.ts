// Logique d'animation de la scène 4, « chemin immersif » (chargée à la demande par TourneeAnimator).
//  - une seule timeline scrubée sur la progression du conteneur (la scène est sticky en CSS, pas d'épinglage JS) ;
//  - la caméra avance sur une route de nuit : un seul plan (« travel ») est translaté en Z (transform seulement) ;
//    un panneau par commune, de chaque côté à tour de rôle, de Songon à Port-Bouët ;
//  - ENTRÉE : on arrive sur Songon ; une étape par commune : la caméra roule jusqu'au panneau, se décale vers lui
//    et s'y arrête ; SORTIE : la caméra dépasse le dernier panneau et la scène s'estompe ;
//  - le décor géométrique d'Abidjan (AbidjanSkyline) glisse lentement derrière la route ;
//  - le bandeau « Prochain arrêt » change au départ vers la commune (opacité de lignes superposées) ;
//  - à l'arrêt du défilement, la vidéo du panneau actif se lance (muette) et se coupe dès que ça rebouge.
import { gsap, ScrollTrigger } from "@/lib/gsap";

/** Part de chaque étape passée à rouler (le reste : arrêt devant le panneau). */
const TRAVEL = 0.4;
/** Durée (en étapes) de l'entrée sur Songon et de la sortie. */
const ENTRY = 1.2;
const OUT = 1.4;
/** Délai sans défilement avant de lancer la vidéo (un peu plus que le lissage du scrub). */
const STOP_DELAY_MS = 650;

export function initTournee(section: HTMLElement, { video }: { video: boolean }): () => void {
  const one = <T extends Element>(name: string) => section.querySelector<T>(`[data-anim="${name}"]`);
  const many = <T extends Element>(name: string) => gsap.utils.toArray<T>(`[data-anim="${name}"]`, section);

  const track = one<HTMLElement>("track");
  const route3d = one<HTMLElement>("route3d");
  const travel = one<HTMLElement>("travel");
  const introText = one<HTMLElement>("intro-text");
  const skyline = one<HTMLElement>("skyline");
  const panels = many<HTMLElement>("panel");
  const videos = many<HTMLVideoElement>("commune-video");
  const banners = many<HTMLElement>("banner"); // une ligne par commune, puis la ligne « Terminus »
  const firstBanner = banners[0];
  const terminus = banners[banners.length - 1];
  if (!track || !route3d || !travel || panels.length === 0 || !firstBanner || !terminus) return () => {};

  const n = panels.length;
  const mm = gsap.matchMedia();

  // Mouvement réduit ou écran bas : composition fixe (grille des communes), rien à animer
  mm.add("(prefers-reduced-motion: no-preference) and (min-height: 600px)", () => {
    // Dimensions lues dans les variables CSS (elles changent selon la taille d'écran)
    const css = () => getComputedStyle(route3d);
    const px = (name: string) => parseFloat(css().getPropertyValue(name)) || 0;
    /** Distance de caméra (translation du plan) pour s'arrêter devant le panneau k. */
    const stopZ = (k: number) => px("--first") + k * px("--gap") - px("--stop");
    /** Décalage latéral : la caméra se tourne vers le panneau actif (gauche pour les rangs pairs). */
    const sideX = (k: number) => (k % 2 === 0 ? 1 : -1) * px("--shift");

    // Les images des panneaux sont demandées dès que la scène approche
    panels.forEach((panel) => {
      const image = panel.querySelector("img");
      if (image && image.loading !== "eager") image.loading = "eager";
    });

    gsap.set(travel, { z: 0, x: 0 });
    gsap.set(banners, { opacity: 0 });

    // ----- Vidéo à l'arrêt -----
    let stopTimer: ReturnType<typeof setTimeout> | undefined;
    let playing: HTMLVideoElement | null = null;
    // Zoom lent dans le panneau à l'arrêt (photo et vidéo, transform seulement), relâché dès que ça rebouge
    let zoomed: HTMLElement | null = null;
    const zoomIn = (panel: HTMLElement) => {
      if (zoomed === panel) return;
      zoomOut();
      const media = panel.querySelectorAll("img, video");
      gsap.to(media, { scale: 1.12, duration: 7, ease: "sine.out", overwrite: true });
      zoomed = panel;
    };
    const zoomOut = () => {
      if (!zoomed) return;
      gsap.to(zoomed.querySelectorAll("img, video"), { scale: 1, duration: 0.6, ease: "power2.out", overwrite: true });
      zoomed = null;
    };
    const haltVideo = () => {
      if (!playing) return;
      playing.style.opacity = "0";
      playing.pause();
      playing = null;
    };
    const halt = () => {
      zoomOut();
      haltVideo();
    };
    const maybePlay = () => {
      if (document.hidden) return;
      // Le lissage du défilement (scrub) n'a pas fini de rattraper la position : on réessaie un peu plus tard
      const smoothing = master.scrollTrigger?.getTween();
      if (smoothing && smoothing.progress() < 1) {
        stopTimer = setTimeout(maybePlay, 150);
        return;
      }
      const t = master.time() - ENTRY;
      if (t < 0 || t >= n) return;
      const frac = t - Math.floor(t);
      // Le panneau n'est à l'arrêt qu'entre l'arrivée et le départ suivant : pas de vidéo pendant le trajet
      if (frac < 0.05 || frac > 1 - TRAVEL - 0.03) return;
      const active = panels[Math.floor(t)];
      if (active) zoomIn(active);
      if (!video) return;
      const clip = videos[Math.floor(t)];
      if (!clip || clip === playing) return;
      haltVideo();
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

    // ----- Étapes : une unité de temps par commune (timeline imbriquée) -----
    const tl = gsap.timeline({ defaults: { ease: "none" } });
    tl.set(firstBanner, { opacity: 1 }, 0);
    panels.forEach((_panel, index) => {
      const departure = index - TRAVEL;
      if (index > 0) {
        tl.fromTo(
          travel,
          { z: () => stopZ(index - 1), x: () => sideX(index - 1) },
          { z: () => stopZ(index), x: () => sideX(index), duration: TRAVEL, ease: "power1.inOut", immediateRender: false },
          departure,
        );
        // « Prochain arrêt » change au départ vers la commune
        const previous = banners[index - 1];
        const banner = banners[index];
        if (previous) tl.set(previous, { opacity: 0 }, departure);
        if (banner) tl.set(banner, { opacity: 1 }, departure);
      }
    });
    // Arrivée : « Terminus : toute la ville »
    const lastBanner = banners[n - 1];
    if (lastBanner) tl.set(lastBanner, { opacity: 0 }, n - TRAVEL);
    tl.set(terminus, { opacity: 1 }, n - TRAVEL);
    tl.set({}, {}, n);

    // ----- Timeline principale : entrée, étapes, sortie -----
    const master = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: track,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.5,
        invalidateOnRefresh: true,
        onUpdate: () => {
          halt();
          clearTimeout(stopTimer);
          stopTimer = setTimeout(maybePlay, STOP_DELAY_MS);
        },
      },
    });
    // Entrée : la route et Songon arrivent, la caméra s'avance jusqu'au premier panneau
    master.fromTo(route3d, { autoAlpha: 0 }, { autoAlpha: 1, duration: ENTRY * 0.6, immediateRender: true }, 0);
    master.fromTo(
      travel,
      { z: 0, x: 0 },
      { z: () => stopZ(0), x: () => sideX(0), duration: ENTRY, ease: "power2.out", immediateRender: false },
      0,
    );
    if (introText) master.fromTo(introText, { opacity: 0 }, { opacity: 1, duration: ENTRY * 0.6, immediateRender: true }, ENTRY * 0.4);
    master.add(tl, ENTRY);
    // Sortie : la caméra dépasse le dernier panneau, la scène s'estompe, puis la section se libère
    master.to(travel, { z: () => stopZ(n - 1) + px("--stop") + px("--gap") * 0.8, x: 0, duration: OUT, ease: "power1.in" }, ENTRY + n);
    master.to(route3d, { autoAlpha: 0, duration: OUT * 0.5, ease: "power1.in" }, ENTRY + n + OUT * 0.5);
    // Décor d'Abidjan : il glisse très lentement et s'approche, pour donner de la profondeur
    if (skyline) master.fromTo(skyline, { xPercent: 4, scale: 1 }, { xPercent: -4, scale: 1.12, duration: ENTRY + n + OUT }, 0);
    master.set({}, {}, ENTRY + n + OUT);

    // will-change seulement tant que la scène est à l'écran
    const visibility = ScrollTrigger.create({
      trigger: section,
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => {
        travel.style.willChange = self.isActive ? "transform" : "";
      },
    });

    return () => {
      clearTimeout(stopTimer);
      halt();
      visibility.kill();
      travel.style.willChange = "";
    };
  });

  ScrollTrigger.sort();
  ScrollTrigger.refresh();

  return () => {
    mm.revert();
  };
}
