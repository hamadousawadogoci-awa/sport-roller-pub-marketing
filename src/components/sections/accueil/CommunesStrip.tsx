"use client";

// Scène 4 : bande horizontale de photos, une par commune (liens vers /zones/[commune]).
// La bande est un vrai conteneur défilant (doigt, trackpad, clavier). Au niveau « full » seulement, elle avance
// seule et lentement, plus vite quand la page défile ; pause au survol, au toucher et au focus.
// Niveaux « lite » et « static » (mouvement réduit), ou sans JavaScript : simple bande à faire défiler à la main.
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { communeHref, communes } from "@/content/communes";
import { communePhoto, communePhotoAlt } from "@/content/communes-images";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

const PIXELS_PER_SECOND = 30;
const MAX_SPEED_BOOST = 3; // vitesse entre 1 et 4 fois la vitesse de base
const RESUME_AFTER_TOUCH_MS = 2000;

function StripList({ clone = false }: { clone?: boolean }) {
  return (
    <ul
      aria-hidden={clone || undefined}
      aria-label={clone ? undefined : "Nos zones d'intervention en images"}
      // La copie ne sert qu'à boucler sans coupure : affichée seulement quand le mouvement automatique est actif
      className={`shrink-0 gap-3 pr-3 ${clone ? "hidden group-data-auto:flex" : "flex"}`}
    >
      {communes.map((commune) => {
        const src = communePhoto(commune.slug);
        if (!src) return null;
        return (
          <li key={commune.slug} className="shrink-0 snap-start">
            <Link
              href={communeHref(commune)}
              tabIndex={clone ? -1 : undefined}
              className="relative block overflow-hidden rounded-2xl border border-neon/40 bg-surface transition-colors hover:border-neon focus-visible:border-neon"
            >
              <Image
                src={src}
                alt={communePhotoAlt(commune.name)}
                width={240}
                height={320}
                loading="lazy"
                draggable={false}
                className="h-64 w-48 object-cover md:h-80 md:w-60"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-2 left-2 rounded-full border border-neon bg-bg/85 px-3 py-1 font-display text-xl leading-none tracking-wide text-neon shadow-neon"
              >
                {commune.name}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function CommunesStrip() {
  const ref = useRef<HTMLDivElement>(null);
  const { tier } = useImmersion();

  useGSAP(
    () => {
      const strip = ref.current;
      if (!strip || tier !== "full") return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const list = strip.querySelector<HTMLElement>("ul");
        if (!list) return;

        strip.setAttribute("data-auto", "");
        // L'accroche (scroll-snap) bloquerait le mouvement continu : elle ne revient que sous le doigt
        strip.style.scrollSnapType = "none";

        const pageScroll = ScrollTrigger.create({ start: 0, end: "max" });
        let position = strip.scrollLeft;
        let speed = 1;
        let hovered = false;
        let focused = false;
        let touching = false;
        let touchedAt = -Infinity;

        const move = (_time: number, deltaMs: number) => {
          const resting = touching || performance.now() - touchedAt < RESUME_AFTER_TOUCH_MS;
          if (hovered || focused || resting) {
            position = strip.scrollLeft; // on repart de là où le visiteur a laissé la bande
            speed = 0;
            return;
          }
          strip.style.scrollSnapType = "none";
          const velocity = pageScroll.getVelocity(); // px/s, négatif en remontant
          const boost = Math.min(1, Math.abs(velocity) / 2000) * MAX_SPEED_BOOST;
          const target = (velocity < -60 ? -1 : 1) * (1 + boost);
          speed += (target - speed) * Math.min(1, deltaMs / 250); // changements lissés
          const loop = list.offsetWidth;
          // position garde les fractions de pixel, que scrollLeft arrondit
          position = (((position + (speed * PIXELS_PER_SECOND * deltaMs) / 1000) % loop) + loop) % loop;
          strip.scrollLeft = position;
        };

        const observer = new IntersectionObserver(([entry]) => {
          gsap.ticker.remove(move);
          if (entry?.isIntersecting) gsap.ticker.add(move);
        });
        observer.observe(strip);

        const listeners = new AbortController();
        const options = { passive: true, signal: listeners.signal };
        const release = () => {
          touching = false;
          touchedAt = performance.now();
        };
        strip.addEventListener("pointerenter", (e) => (hovered = e.pointerType === "mouse"), options);
        strip.addEventListener("pointerleave", () => (hovered = false), options);
        strip.addEventListener("focusin", (e) => (focused = (e.target as Element).matches(":focus-visible")), options);
        strip.addEventListener("focusout", () => (focused = false), options);
        strip.addEventListener(
          "touchstart",
          () => {
            touching = true;
            strip.style.scrollSnapType = "";
          },
          options,
        );
        strip.addEventListener("touchend", release, options);
        strip.addEventListener("touchcancel", release, options);
        // Élan après le geste : tant que la bande glisse, la reprise est repoussée
        strip.addEventListener(
          "scroll",
          () => {
            if (performance.now() - touchedAt < RESUME_AFTER_TOUCH_MS) touchedAt = performance.now();
          },
          options,
        );

        return () => {
          listeners.abort();
          observer.disconnect();
          gsap.ticker.remove(move);
          pageScroll.kill();
          strip.removeAttribute("data-auto");
          strip.style.scrollSnapType = "";
        };
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [tier], revertOnUpdate: true },
  );

  return (
    <div
      ref={ref}
      data-lenis-prevent-horizontal
      className="group relative z-10 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-asphalt px-4 py-4 scroll-px-4 sm:px-6 sm:scroll-px-6"
    >
      <StripList />
      <StripList clone />
    </div>
  );
}
