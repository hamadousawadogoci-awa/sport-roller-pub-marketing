"use client";

// Vidéo de fond différée et réutilisable (storyboard §6.2).
//  - Le poster (AVIF/WebP, adapté à la taille d'écran) est rendu côté serveur : c'est lui qu'on voit tant que la
//    vidéo n'est pas prête, et seul en niveau « static » ou « lite » avec économie de données / connexion lente.
//  - La vidéo est `preload="none"` et sans source : le `src` n'est posé que lorsque le bloc est à un écran,
//    la lecture ne démarre que s'il est visible, et se met en pause hors écran, onglet caché ou sur demande.
//  - Source choisie par media query côté client (les `<source media>` de <video> ne sont pas fiables).
//  - Bouton pause de 44 px (WCAG 2.2.2), affiché seulement quand une vidéo est réellement utilisée.
import { useEffect, useRef, useState } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { shouldUsePosterOnly } from "@/lib/device-tier";

export type HeroVideoVariant = {
  /** Media query pour laquelle cette variante s'applique. Sans `media` : variante par défaut (une seule). */
  media?: string;
  src: string;
  poster: { avif: string; webp: string };
};

type HeroVideoProps = {
  variants: readonly [HeroVideoVariant, ...HeroVideoVariant[]];
  /** Classes de la boîte qui porte le poster et la vidéo (c'est elle que la scène peut déplacer en parallaxe). */
  layerClassName?: string;
  /** Classes de position du bouton pause (par défaut : en haut à droite, sous l'en-tête). */
  buttonClassName?: string;
};

const DEFAULT_BUTTON_POSITION = "right-3 top-[4.5rem]";

export default function HeroVideo({
  variants,
  layerClassName = "absolute inset-0",
  buttonClassName = DEFAULT_BUTTON_POSITION,
}: HeroVideoProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const syncRef = useRef<() => void>(() => {});
  const pausedRef = useRef(false);
  const { tier } = useImmersion();
  const [active, setActive] = useState(false); // une source vidéo est posée : le bouton pause a un sens
  const [playing, setPlaying] = useState(false); // la vidéo joue : fondu poster -> vidéo
  const [paused, setPaused] = useState(false); // pause demandée par le visiteur

  useEffect(() => {
    const root = rootRef.current;
    const video = videoRef.current;
    if (!root || !video || shouldUsePosterOnly(tier)) return;
    video.muted = true; // requis pour la lecture automatique

    const pick = () => {
      const matching = variants.find((v) => v.media && window.matchMedia(v.media).matches);
      return matching ?? variants.find((v) => !v.media) ?? variants[0];
    };

    let near = false;
    let visible = false;
    const sync = () => {
      if (!near) return;
      const wanted = pick().src;
      if (video.dataset.src !== wanted) {
        video.dataset.src = wanted;
        video.src = wanted;
        setActive(true);
      }
      if (visible && !pausedRef.current && !document.hidden) void video.play().catch(() => {});
      else video.pause();
    };
    syncRef.current = sync;

    const nearObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !near) {
          near = true;
          sync();
        }
      },
      { rootMargin: "100% 0px" },
    );
    // « Visible » = au moins 25 % du bloc à l'écran : une simple bande en bas de page ne lance pas la lecture
    const visibleObserver = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1]?.isIntersecting ?? false;
        sync();
      },
      { threshold: 0.25 },
    );
    nearObserver.observe(root);
    visibleObserver.observe(root);

    // Changement de taille d'écran (rotation) : on reprend la bonne source ; onglet caché : pause
    const queries = variants.flatMap((v) => (v.media ? [window.matchMedia(v.media)] : []));
    queries.forEach((query) => query.addEventListener("change", sync));
    document.addEventListener("visibilitychange", sync);

    return () => {
      nearObserver.disconnect();
      visibleObserver.disconnect();
      queries.forEach((query) => query.removeEventListener("change", sync));
      document.removeEventListener("visibilitychange", sync);
      video.pause();
      syncRef.current = () => {};
    };
  }, [tier, variants]);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
    syncRef.current();
  };

  const withMedia = variants.filter((v) => v.media);
  const fallback = variants.find((v) => !v.media) ?? variants[0];

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0">
      <div data-anim="video-layer" className={layerClassName}>
        {/* Poster : décoratif (alt vide), art direction par media query ; l'image par défaut est la version mobile */}
        <picture>
          {withMedia.map((v) => (
            <source key={`${v.src}-avif`} media={v.media} type="image/avif" srcSet={v.poster.avif} />
          ))}
          {withMedia.map((v) => (
            <source key={`${v.src}-webp`} media={v.media} type="image/webp" srcSet={v.poster.webp} />
          ))}
          <source type="image/avif" srcSet={fallback.poster.avif} />
          {/* poster déjà optimisé : <picture> (art direction + AVIF/WebP) plutôt que next/image */}
          <img
            src={fallback.poster.webp}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
        </picture>
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
          onError={() => setPlaying(false)}
          className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${
            playing ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>

      {active && (
        <button
          type="button"
          aria-pressed={paused}
          aria-label="Mettre la vidéo d'ambiance en pause"
          onClick={togglePause}
          className={`pointer-events-auto absolute z-[60] inline-flex size-11 items-center justify-center rounded-full border border-white/25 bg-bg/70 text-text transition-colors hover:border-neon hover:text-neon ${buttonClassName}`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor">
            {paused ? <path d="M8 5.5v13l11-6.5z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
          </svg>
        </button>
      )}
    </div>
  );
}
