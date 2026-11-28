"use client";

// Horloge de la présentation : la vidéo est l'horloge maîtresse (video.currentTime).
// À chaque image, la timeline GSAP reçoit ce temps : pause ou saut dans la vidéo = animation au même instant.
// Si la vidéo est introuvable, une horloge interne prend le relais (lecture muette) pour pouvoir
// prévisualiser l'animation seule.
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { gsap } from "@/lib/gsap";
import { MOTION_DURATION } from "./motion-timeline";

export function useMotionClock(
  videoRef: RefObject<HTMLVideoElement | null>,
  tlRef: RefObject<gsap.core.Timeline | null>,
  /** Export image par image : horloge interne seulement, déplacée par seek() */
  manual = false,
) {
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [time, setTime] = useState(0);
  const useFallback = useRef(manual);
  const fallback = useRef({ t: 0, playing: false });

  const getTime = useCallback(
    () => (useFallback.current ? fallback.current.t : (videoRef.current?.currentTime ?? 0)),
    [videoRef],
  );

  const enableFallback = useCallback(() => {
    useFallback.current = true;
  }, []);

  // Suivi de l'état de lecture de la vidéo
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onError = () => enableFallback();
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", onPause);
    video.addEventListener("error", onError);
    // L'erreur peut être survenue avant l'hydratation
    if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) enableFallback();
    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onPause);
      video.removeEventListener("error", onError);
    };
  }, [videoRef, enableFallback]);

  // Une seule boucle : la timeline suit le temps de la vidéo, l'interface est rafraîchie 4 fois par seconde
  useEffect(() => {
    let shown = -1;
    const tick = (_time: number, deltaMs: number) => {
      const fb = fallback.current;
      if (useFallback.current && fb.playing) {
        fb.t = Math.min(MOTION_DURATION, fb.t + deltaMs / 1000);
        if (fb.t >= MOTION_DURATION) {
          fb.playing = false;
          setPlaying(false);
        }
      }
      const now = getTime();
      tlRef.current?.time(Math.min(now, MOTION_DURATION), false);
      const step = Math.floor(now * 4);
      if (step !== shown) {
        shown = step;
        setTime(now);
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [getTime, tlRef]);

  const play = useCallback(async () => {
    setStarted(true);
    const video = videoRef.current;
    if (!useFallback.current && video) {
      try {
        await video.play();
        return;
      } catch {
        // Vidéo absente ou illisible : on bascule sur l'horloge interne
        if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) enableFallback();
        else return;
      }
    }
    if (fallback.current.t >= MOTION_DURATION) fallback.current.t = 0;
    fallback.current.playing = true;
    setPlaying(true);
  }, [videoRef, enableFallback]);

  const pause = useCallback(() => {
    videoRef.current?.pause();
    fallback.current.playing = false;
    setPlaying(false);
  }, [videoRef]);

  const seek = useCallback(
    (seconds: number) => {
      const t = Math.min(MOTION_DURATION, Math.max(0, seconds));
      fallback.current.t = t;
      const video = videoRef.current;
      if (video && !useFallback.current) video.currentTime = t;
      setTime(t);
    },
    [videoRef],
  );

  /** Repart de zéro (mode enregistrement). */
  const restart = useCallback(() => {
    seek(0);
    return play();
  }, [seek, play]);

  const toggle = useCallback(() => (playing ? pause() : void play()), [playing, pause, play]);

  const skip = useCallback((delta: number) => seek(getTime() + delta), [seek, getTime]);

  return { playing, started, time, play, pause, toggle, seek, skip, restart };
}
