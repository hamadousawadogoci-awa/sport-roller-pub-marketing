"use client";

// Bandeau des communes : vraie liste de liens rendue côté serveur (lisible par Google et sans JS),
// qui défile en boucle quand le mouvement est autorisé. La vitesse suit la vitesse du défilement de la page.
// Sans JS, en mouvement réduit ou au niveau « static » : liste fixe qui passe à la ligne (voir globals.css).
import Link from "next/link";
import { useRef } from "react";
import { communeHref, communes } from "@/content/communes";
import { getDeviceTier } from "@/lib/device-tier";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

const PIXELS_PER_SECOND = 70;
const MAX_SPEED_BOOST = 3; // timeScale entre 1 et 4

// Sans JS, le mode défilement ne serait pas utilisable : on force la liste fixe.
const noScriptCss = `.communes-marquee{overflow-x:visible!important;-webkit-mask-image:none!important;mask-image:none!important}
.communes-track{display:block!important;width:auto!important}
.communes-list{flex-wrap:wrap!important}
.communes-list--clone{display:none!important}
.communes-item:last-child .communes-sep{display:none!important}`;

function WheelSeparator() {
  return (
    <span aria-hidden="true" className="communes-sep flex text-neon-mid">
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <circle cx="12" cy="12" r="9.5" />
        <circle cx="12" cy="12" r="2.6" />
        <path d="M12 2.5v6.9M12 14.6v6.9M2.5 12h6.9M14.6 12h6.9" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function CommuneList({ clone = false }: { clone?: boolean }) {
  return (
    <ul className={`communes-list${clone ? " communes-list--clone" : ""}`} aria-hidden={clone || undefined}>
      {communes.map((commune) => (
        <li key={commune.slug} className="communes-item">
          <Link
            href={communeHref(commune)}

            tabIndex={clone ? -1 : undefined}
            className="inline-flex min-h-11 items-center font-display text-2xl tracking-wide text-neon underline-offset-4 hover:underline focus-visible:underline"
          >
            {commune.name}
          </Link>
          <WheelSeparator />
        </li>
      ))}
    </ul>
  );
}

export default function CommunesMarquee() {
  const navRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const nav = navRef.current;
      if (!nav) return;

      if (getDeviceTier() === "static") {
        nav.setAttribute("data-static", "");
        return;
      }

      const mm = gsap.matchMedia();
      mm.add(
        { motion: "(prefers-reduced-motion: no-preference)", finePointer: "(hover: hover) and (pointer: fine)" },
        (ctx) => {
          if (!ctx.conditions?.motion) return;
          const track = nav.querySelector<HTMLElement>(".communes-track");
          const list = nav.querySelector<HTMLElement>(".communes-list");
          if (!track || !list) return;

          const loop = gsap.to(track, {
            xPercent: -50,
            duration: Math.max(20, list.scrollWidth / PIXELS_PER_SECOND),
            ease: "none",
            repeat: -1,
          });

          // La vitesse (timeScale) suit la vitesse de défilement ; quickTo lisse les changements
          const speed = { value: 1 };
          const setSpeed = gsap.quickTo(speed, "value", {
            duration: 0.5,
            ease: "power3.out",
            onUpdate: () => loop.timeScale(speed.value),
          });
          const pageScroll = ScrollTrigger.create({ start: 0, end: "max" });
          let hovered = false;
          let focused = false;
          let lastTarget = 1;

          const follow = () => {
            const velocity = pageScroll.getVelocity(); // px/s, négatif en remontant
            const boost = Math.min(1, Math.abs(velocity) / 2000) * MAX_SPEED_BOOST;
            const direction = velocity < -60 ? -1 : 1;
            const target = hovered || focused ? 0 : direction * (1 + boost);
            if (Math.abs(target - lastTarget) > 0.02) {
              lastTarget = target;
              setSpeed(target);
            }
          };

          // Hors écran : animation en pause et plus de suivi de la vitesse
          const visibility = ScrollTrigger.create({
            trigger: nav,
            start: "top bottom",
            end: "bottom top",
            onToggle: (self) => {
              loop.paused(!self.isActive);
              if (self.isActive) gsap.ticker.add(follow);
              else gsap.ticker.remove(follow);
            },
          });

          // Pause au survol (souris) et au focus clavier
          const onEnter = () => {
            hovered = true;
          };
          const onLeave = () => {
            hovered = false;
          };
          const onFocusIn = () => {
            focused = true;
          };
          const onFocusOut = (event: FocusEvent) => {
            if (!nav.contains(event.relatedTarget as Node | null)) focused = false;
          };
          nav.addEventListener("focusin", onFocusIn);
          nav.addEventListener("focusout", onFocusOut);
          if (ctx.conditions.finePointer) {
            nav.addEventListener("pointerenter", onEnter);
            nav.addEventListener("pointerleave", onLeave);
          }

          return () => {
            gsap.ticker.remove(follow);
            nav.removeEventListener("focusin", onFocusIn);
            nav.removeEventListener("focusout", onFocusOut);
            nav.removeEventListener("pointerenter", onEnter);
            nav.removeEventListener("pointerleave", onLeave);
            visibility.kill();
            pageScroll.kill();
          };
        },
      );
      return () => mm.revert();
    },
    { scope: navRef },
  );

  return (
    <nav ref={navRef} aria-label="Communes desservies" className="communes-marquee">
      <noscript>
        <style>{noScriptCss}</style>
      </noscript>
      <div className="communes-track">
        <CommuneList />
        <CommuneList clone />
      </div>
    </nav>
  );
}
