// Spirale de la séquence « moment » (chargée par MomentAnimator). Les 100 éléments sont sur une hélice régulière :
// l'élément i est à l'angle i × (2π / T) et à la hauteur i × pas (T éléments par tour : 9 sur ordinateur, 6 sur mobile).
// Le défilement fait monter et tourner l'hélice d'un élément à la fois (p = position, en nombre d'éléments) :
//   - un élément apparaît en entrant par le bas (opacité 0 → 1 sur un pas), sort par le haut (1 → 0), sans hasard ;
//   - devant (face à l'écran) il est net et grand ; derrière l'axe il est plus petit et plus sombre (profondeur) ;
//   - le pas d'angle garantit que les cartes de devant ne se touchent pas.
// Le rythme est constant : la spirale ne s'arrête qu'à la fin de la séquence, puis les boutons des deux univers
// apparaissent et la section se détache (sticky) pour laisser monter la suite de l'accueil.
// Les images sont posées à l'approche ; au plus 2 vidéos jouent (les plus proches de l'avant) ; sur mobile, les
// vidéos lourdes et, en niveau lite, toutes les vidéos restent en poster. transform et opacity seulement.
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { shouldUsePosterOnly, type DeviceTier } from "@/lib/device-tier";
import { MOMENT_CHAPTERS } from "@/content/moment";

const CONDITION = "(prefers-reduced-motion: no-preference) and (min-height: 600px)";
const INTRO_SLOTS = 5; // éléments qui entrent tout seuls à l'arrivée, avant que le défilement ne prenne le relais
const CTA_FROM = 0.85; // progression du défilement où les boutons arrivent
const SETTLED = 0.4; // écart de la spirale (en éléments) sous lequel on la considère posée (le lissage peut être lent sur un téléphone)
const IDLE_MS = 1000; // arrêt du défilement avant l'ouverture de la vidéo du centre
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function initMoment(section: HTMLElement, tier: DeviceTier): () => void {
  const track = section.querySelector<HTMLElement>('[data-anim="track"]');
  const stage = track?.firstElementChild as HTMLElement | null;
  const items = Array.from(section.querySelectorAll<HTMLElement>("[data-item]"));
  const caption = section.querySelector<HTMLElement>("[data-caption]");
  const cta = section.querySelector<HTMLElement>("[data-cta]");
  const thread = section.querySelector<HTMLElement>("[data-thread]");
  const stop = section.querySelector<HTMLElement>("[data-stop]");
  const stopVideo = stop?.querySelector<HTMLVideoElement>("video") ?? null;
  if (!track || !stage || items.length === 0) return () => undefined;

  const at = (i: number) => items[i] as HTMLElement;
  const mm = gsap.matchMedia();

  mm.add(CONDITION, () => {
    const N = items.length;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const T = mobile ? 6 : 9;
    const dTheta = (2 * Math.PI) / T;
    const allowVideo = tier === "full"; // vidéos des cartes de la spirale
    // Vidéo du centre à l'arrêt : permise aussi en niveau « lite » (téléphones modestes), sauf économie de données ou connexion lente
    const allowStop = !shouldUsePosterOnly(tier);

    // Géométrie (mesurée à l'init et à chaque redimensionnement)
    let R = 0;
    let dy = 0;
    let shift = 0;
    const measure = () => {
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      const cw = at(0).offsetWidth;
      // Rayon : cartes de devant espacées d'au moins leur largeur, sans sortir de l'écran
      const wanted = (cw * 1.05) / Math.sin(dTheta);
      R = Math.min(Math.max(wanted, W * (mobile ? 0.2 : 0.3)), (W - cw) / 2);
      dy = (H * (mobile ? 0.7 : 0.72)) / T;
      shift = H * 0.03;
    };
    measure();

    // État par élément
    const loaded: boolean[] = new Array<boolean>(N).fill(false);
    const lastZ = new Array<number>(N).fill(-1);
    const lastOpacity = new Array<number>(N).fill(-1);

    const load = (i: number) => {
      if (loaded[i]) return;
      loaded[i] = true;
      const el = at(i);
      el.querySelectorAll<HTMLSourceElement>("source[data-srcset]").forEach((s) => {
        s.srcset = s.dataset.srcset ?? "";
      });
      const img = el.querySelector<HTMLImageElement>("img[data-src]");
      if (img) img.src = img.dataset.src ?? "";
    };

    const videoOk = (video: HTMLVideoElement) => allowVideo && !(mobile && video.hasAttribute("data-heavy"));

    // Position cible (en éléments) : pilotée par le défilement, plus entrée automatique des premiers éléments
    let scrollP = 0;
    let target = -T;
    let current = -T;
    let intro = 0;
    let progress = 0;
    let chapter = 0;
    let frame = 0;
    let dirty = true;

    const pFromProgress = (s: number) => -T + INTRO_SLOTS + clamp(s / CTA_FROM, 0, 1) * (N + T - INTRO_SLOTS);

    const render = (p: number) => {
      const from = Math.max(0, Math.floor(p) - 1);
      const to = Math.min(N - 1, Math.ceil(p + T) + 1);
      for (let i = 0; i < N; i += 1) {
        const el = at(i);
        if (i < from || i > to) {
          if (lastOpacity[i] !== 0) {
            el.style.opacity = "0";
            lastOpacity[i] = 0;
          }
          continue;
        }
        const t = i - p;
        const theta = t * dTheta;
        const depth = Math.cos(theta); // 1 = devant, -1 = derrière
        const x = R * Math.sin(theta);
        const y = (t - T / 2) * dy + shift;
        const scale = 0.6 + 0.4 * ((depth + 1) / 2);
        const shade = clamp((depth + 0.35) / 0.75, 0.28, 1);
        const opacity = shade * clamp(T - t, 0, 1) * clamp(t + 1, 0, 1);
        el.style.transform = `translate3d(-50%, -50%, 0) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        const o = Math.round(opacity * 100) / 100;
        if (lastOpacity[i] !== o) {
          el.style.opacity = String(o);
          lastOpacity[i] = o;
        }
        const z = Math.round((depth + 1) * 100);
        if (lastZ[i] !== z) {
          el.style.zIndex = String(z);
          lastZ[i] = z;
        }
      }
      // Images : posées un peu avant l'entrée
      for (let i = Math.max(0, Math.floor(p)); i <= Math.min(N - 1, Math.ceil(p + T) + 4); i += 1) load(i);

      // Légende : chapitre de l'élément au milieu de la spirale
      if (caption) {
        const mid = clamp(Math.round(p + T / 2), 0, N - 1);
        const c = Number(at(mid).dataset.chapter ?? 0);
        if (c !== chapter) {
          chapter = c;
          caption.textContent = MOMENT_CHAPTERS[c] ?? "";
          gsap.fromTo(caption, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, overwrite: true });
        }
      }
    };

    // Vidéos : source posée à l'approche, 2 lectures au plus (les plus proches de l'avant)
    let panelOn = false;
    let panelAmt = 0; // 0 = fermé, 1 = ouvert (cache le texte du centre)
    let lastMove = performance.now();
    const clips = items.map((el) => el.querySelector<HTMLVideoElement>("video")).filter((v): v is HTMLVideoElement => !!v && allowStop && !(mobile && v.hasAttribute("data-heavy")));
    let clipIdx = 0;

    const updateVideos = (p: number) => {
      if (panelOn) {
        items.forEach((el) => el.querySelector("video")?.pause());
        return;
      }
      const candidates: { video: HTMLVideoElement; score: number }[] = [];
      for (let i = Math.max(0, Math.floor(p)); i <= Math.min(N - 1, Math.ceil(p + T) + 2); i += 1) {
        const video = at(i).querySelector<HTMLVideoElement>("video");
        if (!video || !videoOk(video)) continue;
        if (!video.getAttribute("src")) video.src = video.dataset.src ?? "";
        const t = i - p;
        if (t < 0.5 || t > T - 0.5) continue;
        candidates.push({ video, score: 1 - Math.cos(t * dTheta) });
      }
      candidates.sort((a, b) => a.score - b.score);
      const playing = new Set(candidates.slice(0, 2).map((c) => c.video));
      items.forEach((el) => {
        const video = el.querySelector<HTMLVideoElement>("video");
        if (!video || !video.getAttribute("src")) return;
        if (playing.has(video)) void video.play().catch(() => undefined);
        else if (!video.paused) video.pause();
      });
    };

    // Messages : une bulle à la fois au centre, elle apparaît, reste 4 s, disparaît, puis la suivante (boucle)
    const cards = Array.from(section.querySelectorAll<HTMLElement>("[data-notif]"));
    const notifTl = gsap.timeline({ repeat: -1, delay: 1 });
    cards.forEach((card) => {
      notifTl
        .fromTo(card, { y: 26, scale: 0.92, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.45, ease: "back.out(1.6)" })
        .to(card, { y: -14, scale: 0.97, autoAlpha: 0, duration: 0.35, ease: "power2.in" }, "+=4")
        .to({}, { duration: 0.4 });
    });
    const pauseNotif = () => void notifTl.pause();
    const resumeNotif = () => void notifTl.resume();
    thread?.addEventListener("pointerenter", pauseNotif);
    thread?.addEventListener("pointerleave", resumeNotif);
    thread?.addEventListener("focusin", pauseNotif);
    thread?.addEventListener("focusout", resumeNotif);

    // Visibilité du conteneur : visible après l'entrée, s'efface à l'arrivée des boutons de fin et pendant la vidéo du centre
    const updateThread = () => {
      if (!thread) return;
      const o = intro * (1 - panelAmt) * (1 - clamp((progress - (CTA_FROM - 0.05)) / 0.06, 0, 1));
      thread.style.opacity = o.toFixed(2);
      thread.style.display = o < 0.02 ? "none" : ""; // le cycle continue en coulisse (état gardé par GSAP)
    };

    // Vidéo du centre : à l'arrêt du défilement, les vidéos du client s'enchaînent (muettes) ; elle se ferme au défilement
    const startClip = () => {
      const clip = clips[clipIdx % clips.length];
      if (!stopVideo || !clip) return;
      stopVideo.muted = true; // iOS : lecture automatique seulement muette et en ligne
      stopVideo.defaultMuted = true;
      stopVideo.playsInline = true;
      stopVideo.setAttribute("playsinline", "");
      stopVideo.setAttribute("webkit-playsinline", ""); // navigateurs intégrés / anciens iOS : lecture dans la page, jamais en plein écran
      stopVideo.poster = clip.poster;
      stopVideo.src = clip.dataset.src ?? "";
      void stopVideo.play().catch(() => undefined);
    };
    const onEnded = () => {
      clipIdx += 1;
      if (panelOn) startClip();
    };
    stopVideo?.addEventListener("ended", onEnded);

    const showPanel = () => {
      if (!stop || !stopVideo || clips.length === 0 || panelOn) return;
      panelOn = true;
      startClip();
      updateVideos(current);
      gsap.to(stop, { opacity: 1, scale: 1, duration: 0.45, ease: "power2.out", overwrite: true });
      gsap.to({ v: panelAmt }, { v: 1, duration: 0.45, onUpdate() { panelAmt = (this.targets()[0] as { v: number }).v; dirty = true; } });
    };
    const hidePanel = () => {
      if (!stop || !stopVideo || !panelOn) return;
      panelOn = false;
      clipIdx += 1;
      gsap.to(stop, { opacity: 0, scale: 0.92, duration: 0.3, ease: "power2.in", overwrite: true, onComplete: () => stopVideo.pause() });
      gsap.to({ v: panelAmt }, { v: 0, duration: 0.3, onUpdate() { panelAmt = (this.targets()[0] as { v: number }).v; dirty = true; } });
      updateVideos(current);
    };
    if (stop) gsap.set(stop, { opacity: 0, scale: 0.92 });

    // Arrêt du défilement : basé sur les événements (scroll + toucher), pas sur la fin du lissage de la spirale
    let touching = false;
    const onScroll = () => {
      lastMove = performance.now();
    };
    const onTouchStart = () => {
      touching = true;
      lastMove = performance.now();
    };
    const onTouchEnd = () => {
      touching = false;
      lastMove = performance.now();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });

    const trigger = ScrollTrigger.create({
      trigger: track,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        progress = self.progress;
        scrollP = pFromProgress(progress);
        lastMove = performance.now();
        if (panelOn) hidePanel();
        dirty = true;
      },
    });
    progress = trigger.progress;
    scrollP = pFromProgress(progress);

    // Entrée automatique des premiers éléments (2,4 s), puis le défilement mène
    const introTween = gsap.to({ v: 0 }, {
      v: 1,
      duration: 3.2,
      ease: "power1.inOut",
      onUpdate() {
        intro = (this.targets()[0] as { v: number }).v;
        dirty = true;
      },
    });

    const tick = () => {
      target = scrollP - INTRO_SLOTS * (1 - intro);
      const diff = target - current;
      if (Math.abs(diff) > 0.0008) {
        current += diff * 0.14;
        dirty = true;
      }
      if (allowStop && !panelOn && intro >= 1 && !touching && Math.abs(diff) < SETTLED && trigger.isActive && progress < CTA_FROM - 0.03 && performance.now() - lastMove > IDLE_MS) showPanel();
      if (!dirty) return;
      dirty = false;
      render(current);
      frame += 1;
      updateThread();
      if (frame % 8 === 0) updateVideos(current);
      if (cta) {
        const u = clamp((progress - CTA_FROM) / 0.09, 0, 1);
        cta.style.opacity = String(u);
        cta.style.transform = `translate3d(0, ${((1 - u) * 24).toFixed(1)}px, 0)`;
        cta.style.pointerEvents = u > 0.6 ? "auto" : "none";
      }
    };

    if (cta) {
      cta.style.opacity = "0";
      cta.style.pointerEvents = "none";
    }
    gsap.ticker.add(tick);

    const observer = new ResizeObserver(() => {
      measure();
      dirty = true;
    });
    observer.observe(stage);

    return () => {
      gsap.ticker.remove(tick);
      observer.disconnect();
      trigger.kill();
      introTween.kill();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      stopVideo?.removeEventListener("ended", onEnded);
      if (stopVideo) {
        stopVideo.pause();
        stopVideo.removeAttribute("src");
      }
      if (stop) gsap.killTweensOf(stop);
      notifTl.kill();
      thread?.removeEventListener("pointerenter", pauseNotif);
      thread?.removeEventListener("pointerleave", resumeNotif);
      thread?.removeEventListener("focusin", pauseNotif);
      thread?.removeEventListener("focusout", resumeNotif);
      cards.forEach((card) => gsap.set(card, { clearProps: "all" }));
      if (thread) {
        thread.style.opacity = "";
        thread.style.display = "";
      }
      items.forEach((el) => {
        el.style.transform = "";
        el.style.opacity = "";
        el.style.zIndex = "";
        el.querySelector("video")?.pause();
      });
      if (cta) {
        cta.style.opacity = "";
        cta.style.transform = "";
        cta.style.pointerEvents = "";
      }
      if (caption) caption.textContent = MOMENT_CHAPTERS[0];
    };
  });

  return () => mm.revert();
}
