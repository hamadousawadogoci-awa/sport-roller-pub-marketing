"use client";

// Bandeau de musique de l'accueil (fixe, en bas à gauche) : Pause / Lecture et Couper / Rétablir le son.
// Le lecteur est partagé avec l'ouverture (window.srpmMusic, créé au clic sur « Entrer avec le son », en boucle).
// Si le visiteur n'a pas choisi le son, rien ne démarre seul : le bouton « Lecture » crée le lecteur au clic.
// Une vidéo ou un audio avec son qui démarre (ex. la vidéo de présentation) met la musique en pause ; elle ne reprend
// qu'au clic. Les vidéos muettes ne l'interrompent pas. En quittant l'accueil, la musique s'arrête.
import { useCallback, useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    srpmMusic?: HTMLAudioElement;
  }
}

const MUSIC_SRC = "/media/optimise/ouverture-musique.mp3";
const MUSIC_EVENT = "srpm-music";

function getAudio(): HTMLAudioElement {
  if (!window.srpmMusic) {
    const audio = new Audio(MUSIC_SRC);
    audio.loop = true;
    audio.volume = 0.6;
    window.srpmMusic = audio;
    window.dispatchEvent(new CustomEvent(MUSIC_EVENT));
  }
  return window.srpmMusic;
}

const buttonClass =
  "flex size-11 items-center justify-center rounded-full border border-neon/60 bg-bg/80 text-neon backdrop-blur-md transition-colors hover:bg-neon hover:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon";

export default function MusicControl() {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const attachedRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const sync = () => {
      const audio = attachedRef.current;
      if (!audio) return;
      setPlaying(!audio.paused);
      setMuted(audio.muted);
    };
    const attach = () => {
      const audio = window.srpmMusic;
      if (!audio || audio === attachedRef.current) return;
      attachedRef.current = audio;
      audio.addEventListener("play", sync);
      audio.addEventListener("pause", sync);
      audio.addEventListener("volumechange", sync);
      sync();
    };
    attach();
    window.addEventListener(MUSIC_EVENT, attach);

    // Autre média avec son qui joue : la musique se met en pause (reprise au clic seulement)
    const onOtherMedia = (event: Event) => {
      const media = event.target;
      const music = attachedRef.current;
      if (!(media instanceof HTMLMediaElement) || !music || media === music) return;
      if (!media.paused && !media.muted && media.volume > 0 && !music.paused) music.pause();
    };
    document.addEventListener("play", onOtherMedia, true);
    document.addEventListener("volumechange", onOtherMedia, true);

    return () => {
      window.removeEventListener(MUSIC_EVENT, attach);
      document.removeEventListener("play", onOtherMedia, true);
      document.removeEventListener("volumechange", onOtherMedia, true);
      const audio = attachedRef.current;
      if (audio) {
        audio.removeEventListener("play", sync);
        audio.removeEventListener("pause", sync);
        audio.removeEventListener("volumechange", sync);
        audio.pause(); // on quitte l'accueil : plus de musique
      }
      attachedRef.current = null;
    };
  }, []);

  const togglePlay = useCallback(() => {
    const audio = getAudio();
    if (audio.paused) void audio.play().catch(() => undefined);
    else audio.pause();
  }, []);

  const toggleMute = useCallback(() => {
    const audio = getAudio();
    audio.muted = !audio.muted;
  }, []);

  return (
    <div
      role="group"
      aria-label="Musique de l'accueil"
      className="ink-dark fixed left-4 z-30 flex items-center gap-2 bottom-[calc(env(safe-area-inset-bottom)+5rem)] md:bottom-6"
    >
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Mettre la musique en pause" : "Lancer la musique"}
        title={playing ? "Pause" : "Lecture"}
        className={buttonClass}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
          {playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
        </svg>
      </button>
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? "Rétablir le son" : "Couper le son"}
        aria-pressed={muted}
        title={muted ? "Rétablir le son" : "Couper le son"}
        className={buttonClass}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none" />
          {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
        </svg>
      </button>
    </div>
  );
}
