"use client";

// Lecteur « défilement → image » (réutilisable). Une photo dans un cadre : quand le cadre traverse l'écran,
// la photo avance (travelling avant : zoom léger + glissement latéral). Seuls transform et opacity sont animés.
//
// Chargement : <picture> AVIF puis WebP (versions -640 / -1080 déjà générées), fetchPriority="high" avec `priority`.
// Image de repli instantanée : un flou de 24 px (~0,3 Ko, en ligne dans le HTML) s'affiche avant la photo.
// Niveau lite ou static, mouvement réduit, sans JavaScript : la même photo, fixe (aucun mouvement, rien de retiré).
// Les calculs sont dans src/lib/scroll-image.ts. Pour une vraie séquence d'images (canvas) : à écrire plus tard.
import { useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { getDeviceTier } from "@/lib/device-tier";
import { gsap, useGSAP } from "@/lib/gsap";
import { DEFAULT_MOTION, frameAt, type ScrollImageMotion } from "@/lib/scroll-image";

type ScrollImageProps = {
  /** Chemin sans suffixe ni extension, ex. "/images/services/distribution-flyers-automobilistes-01" */
  base: string;
  alt: string;
  /** Dimensions de la version -1080 (réserve la place : aucun saut de mise en page) */
  width: number;
  height: number;
  /** Flou de repli : data URI d'une image de 24 px */
  blur: string;
  /** Point de la photo gardé visible quand le cadre la recadre (CSS object-position) */
  objectPosition?: string;
  sizes?: string;
  motion?: ScrollImageMotion;
  /** Photo visible dès l'arrivée sur la page : chargée en priorité */
  priority?: boolean;
  /** Classes du cadre (taille, forme). Le cadre est toujours en overflow masqué. */
  className?: string;
};

export default function ScrollImage({
  base,
  alt,
  width,
  height,
  blur,
  objectPosition = "50% 50%",
  sizes = "(min-width: 1024px) 40vw, 92vw",
  motion = DEFAULT_MOTION,
  priority = false,
  className = "",
}: ScrollImageProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const moverRef = useRef<HTMLDivElement>(null);
  const { tier } = useImmersion();

  useGSAP(
    () => {
      const frame = frameRef.current;
      const mover = moverRef.current;
      // Seul le niveau « full » anime : lite, static et mouvement réduit gardent la photo fixe
      if (!frame || !mover || getDeviceTier() !== "full") return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const apply = (progress: number) => {
          const { scale, shift } = frameAt(progress, motion);
          mover.style.transform = `translate3d(${shift.toFixed(3)}%,0,0) scale(${scale.toFixed(4)})`;
        };
        const state = { p: 0 };
        apply(0);
        gsap.to(state, {
          p: 1,
          ease: "none",
          onUpdate: () => apply(state.p),
          // Le cadre traverse l'écran : 0 quand il entre par le bas, 1 quand il sort par le haut.
          // clamp() : s'il est déjà visible au chargement (ordinateur), le mouvement part de 0 et non de la moitié.
          scrollTrigger: { trigger: frame, start: "clamp(top bottom)", end: "bottom top", scrub: 0.5 },
        });
        return () => {
          mover.style.transform = "";
        };
      });
      return () => mm.revert();
    },
    { dependencies: [tier], revertOnUpdate: true, scope: frameRef },
  );

  return (
    <div ref={frameRef} className={`relative isolate overflow-hidden ${className}`}>
      {/* Repli instantané : flou de la photo, visible tant que la vraie photo n'est pas arrivée */}
      <div
        aria-hidden="true"
        className="absolute inset-0 scale-110 bg-cover bg-center blur-xl"
        style={{ backgroundImage: `url(${blur})` }}
      />
      <div ref={moverRef} className="absolute inset-0 will-change-transform">
        <picture>
          <source type="image/avif" srcSet={`${base}-640.avif 640w, ${base}-1080.avif 960w`} sizes={sizes} />
          <source type="image/webp" srcSet={`${base}-640.webp 640w, ${base}-1080.webp 960w`} sizes={sizes} />
          <img
            src={`${base}-1080.webp`}
            alt={alt}
            width={width}
            height={height}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className="size-full object-cover"
            style={{ objectPosition }}
          />
        </picture>
      </div>
    </div>
  );
}
