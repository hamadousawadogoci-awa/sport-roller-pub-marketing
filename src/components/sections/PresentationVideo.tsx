"use client";

// Vidéo de présentation (export de /motion, 1:37, avec voix off) affichée sur l'accueil.
// - Rien n'est téléchargé avant le clic : preload="none" + poster seul (accueil rapide sur mobile).
// - Lecture uniquement à la demande, avec le son et les commandes natives du navigateur (accessibles).
// - Source 720p sur mobile, 1080p sur grand écran (choisie côté client : les <source media> ne sont pas fiables).
import { useEffect, useRef } from "react";
import Container from "@/components/layout/Container";
import { RevealTitle } from "@/components/ui/Reveal";

const VIDEO = {
  small: "/media/optimise/motion-presentation-720.mp4",
  large: "/media/optimise/motion-presentation-1080.mp4",
  poster: "/media/optimise/motion-presentation-poster.webp",
} as const;

export default function PresentationVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  // La source est posée après l'hydratation ; avec preload="none", rien n'est chargé avant « Lecture »
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.src = window.matchMedia("(min-width: 1024px)").matches ? VIDEO.large : VIDEO.small;
  }, []);

  return (
    <Container as="section" flush className="py-12 sm:py-16">
      <RevealTitle className="mb-6 font-display text-3xl uppercase text-text sm:text-5xl">
        Découvrez-nous en vidéo
      </RevealTitle>
      <div className="overflow-hidden rounded-2xl border border-neon/40 bg-black shadow-[0_0_40px_var(--glow-neon-soft)]">
        <video
          ref={videoRef}
          poster={VIDEO.poster}
          controls
          preload="none"
          playsInline
          className="aspect-video w-full bg-black"
          aria-label="Présentation de Sport Roller Pub Marketing en vidéo (1 min 37, avec voix off)"
        />
      </div>
    </Container>
  );
}
