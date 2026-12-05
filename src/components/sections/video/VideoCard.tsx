"use client";

// Carte vidéo et lecteur.
//  - Carte (vrai bouton) : aperçu muet en boucle, chargé et joué seulement quand elle est visible.
//  - Lecteur (<dialog> modal : focus enfermé, Échap) : s'ouvre depuis la carte, vidéo complète avec le son,
//    chargée au clic. play() est appelé dans le geste de l'utilisateur (exigé par iPhone et Android).
//  - Niveau lite / mouvement réduit : poster seul, ouverture sans animation, pas de parallaxe.
import { useCallback, useEffect, useRef, useState } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { presentationVideo as video } from "@/content/presentation-video";
import { getDeviceTier, prefersReducedMotion } from "@/lib/device-tier";
import { getLenis } from "@/lib/lenis";

const DURATION = 550;
const EASING = "cubic-bezier(0.65, 0, 0.25, 1)";
const PARALLAX = 14; // px

const animated = () => getDeviceTier() === "full" && !prefersReducedMotion();

export default function VideoCard() {
  const cardRef = useRef<HTMLButtonElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLVideoElement>(null);
  const syncRef = useRef<() => void>(() => {});
  const openRef = useRef(false);
  const closingRef = useRef(false);
  const [open, setOpen] = useState(false);
  const { tier } = useImmersion();

  // Aperçu : joue seulement si la carte est visible, l'onglet affiché et le lecteur fermé
  useEffect(() => {
    const card = cardRef.current;
    const preview = previewRef.current;
    if (!card || !preview || !animated()) return;
    preview.muted = true;
    let visible = false;
    let frame = 0;

    const sync = () => {
      if (visible && !document.hidden && !openRef.current) {
        if (!preview.getAttribute("src")) preview.src = video.preview;
        void preview.play().catch(() => {});
      } else {
        preview.pause();
      }
    };
    syncRef.current = sync;

    // Très légère parallaxe de la carte (transform seulement, uniquement quand elle est à l'écran)
    const move = () => {
      frame = 0;
      const box = card.parentElement!.getBoundingClientRect();
      const offset = (box.top + box.height / 2 - window.innerHeight / 2) / window.innerHeight;
      card.style.transform = `translate3d(0, ${(Math.max(-1, Math.min(1, offset)) * PARALLAX).toFixed(1)}px, 0)`;
    };
    const onScroll = () => {
      if (visible && !openRef.current && !frame) frame = requestAnimationFrame(move);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        sync();
        onScroll();
      },
      { threshold: 0.25 },
    );
    observer.observe(card);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", sync);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", sync);
      cancelAnimationFrame(frame);
      card.style.transform = "";
      preview.pause();
      syncRef.current = () => {};
    };
  }, [tier]);

  const lockPage = useCallback((locked: boolean) => {
    document.documentElement.style.overflow = locked ? "hidden" : "";
    if (locked) getLenis()?.stop();
    else getLenis()?.start();
  }, []);

  // Changement de page lecteur ouvert : on rend le défilement
  useEffect(
    () => () => {
      if (openRef.current) lockPage(false);
    },
    [lockPage],
  );

  /** Ouverture « en bande » : la zone visible part de la carte, devient une bande pleine largeur, puis tout l'écran. */
  const morph = (direction: "normal" | "reverse") => {
    const dialog = dialogRef.current;
    const frame = frameRef.current;
    const card = cardRef.current;
    if (!dialog || !frame || !card || !animated()) return null;
    const from = card.getBoundingClientRect();
    const to = frame.getBoundingClientRect();
    const view = dialog.getBoundingClientRect();
    const top = from.top - view.top;
    const bottom = view.bottom - from.bottom;
    const options: KeyframeAnimationOptions = { duration: DURATION, easing: EASING, direction, fill: "both" };
    const screen = dialog.animate(
      [
        { clipPath: `inset(${top}px ${view.right - from.right}px ${bottom}px ${from.left - view.left}px round 16px)` },
        { clipPath: `inset(${top}px 0px ${bottom}px 0px round 0px)`, offset: 0.5 },
        { clipPath: "inset(0px 0px 0px 0px round 0px)" },
      ],
      options,
    );
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const move = frame.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: "none" }],
      options,
    );
    return { screen, move };
  };

  const openPlayer = () => {
    const dialog = dialogRef.current;
    const player = playerRef.current;
    if (!dialog || !player || openRef.current) return;
    openRef.current = true;
    closingRef.current = false;
    setOpen(true);
    syncRef.current();
    lockPage(true);
    dialog.showModal();
    if (!player.getAttribute("src")) {
      player.src = window.matchMedia("(min-width: 1024px)").matches ? video.large : video.small;
    }
    player.muted = false;
    // Dans le geste du clic : lecture avec le son autorisée
    void player.play().catch(() => {});
    const animation = morph("normal");
    animation?.screen.finished.then(() => {
      animation.screen.cancel();
      animation.move.cancel();
    }, () => {});
  };

  /** Après la fermeture du dialogue, quelle qu'en soit la cause */
  const onClosed = () => {
    if (!openRef.current) return;
    openRef.current = false;
    closingRef.current = false;
    setOpen(false);
    playerRef.current?.pause();
    dialogRef.current?.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    lockPage(false);
    cardRef.current?.focus({ preventScroll: true });
    syncRef.current();
  };

  const closePlayer = () => {
    const dialog = dialogRef.current;
    if (!dialog || closingRef.current) return;
    closingRef.current = true;
    playerRef.current?.pause();
    const animation = morph("reverse");
    if (animation) animation.screen.finished.then(() => dialog.close(), () => dialog.close());
    else dialog.close();
  };

  return (
    <>
      <button
        ref={cardRef}
        type="button"
        onClick={openPlayer}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Voir la présentation (vidéo de 1 min 37, avec voix off)"
        className="video-card"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- poster déjà optimisé */}
        <img src={video.previewPoster} alt="" width={640} height={360} loading="lazy" decoding="async" />
        <video ref={previewRef} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} disablePictureInPicture />
        <span className="video-card__play" aria-hidden="true">
          <span className="video-card__icon">
            <svg viewBox="0 0 24 24" className="size-7" fill="currentColor">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          </span>
          <span className="video-card__label">Voir la présentation</span>
        </span>
      </button>

      <dialog
        ref={dialogRef}
        aria-modal="true"
        aria-label="Présentation de Sport Roller Pub Marketing"
        className="video-player ink-dark"
        onClose={onClosed}
        onCancel={(event) => {
          event.preventDefault();
          closePlayer();
        }}
        onClick={(event) => {
          // Clic en dehors de la vidéo et du bouton
          if (event.target === event.currentTarget) closePlayer();
        }}
      >
        <button type="button" onClick={closePlayer} className="video-player__close">
          Fermer <span aria-hidden="true">✕</span>
        </button>
        <div ref={frameRef} className="video-player__frame">
          <video
            ref={playerRef}
            controls
            playsInline
            preload="none"
            poster={open ? video.poster : undefined}
            aria-label="Vidéo de présentation (1 min 37, avec voix off)"
          />
        </div>
      </dialog>
    </>
  );
}
