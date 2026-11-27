"use client";

// Animations de la scène 1 (le balisage vient de SceneDepart, rendu côté serveur) :
//  1. intro ≤ 2,2 s, jouée une fois par session : contour néon du logo, feux 3-2-1-GO, roue, allumage du H1 ;
//  2. effet au défilement : la roue sort à droite, le bloc texte remonte et s'estompe (sans épinglage).
// Rien n'est caché dans le HTML serveur : le H1 est visible dès le premier affichage (blanc « éteint »),
// seul un calque néon décoratif dupliqué est animé (opacité uniquement).
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { getDeviceTier } from "@/lib/device-tier";
import { gsap, loadIntroPlugins, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { scrollToTarget } from "@/lib/lenis";

const INTRO_DURATION = 2.2;
const LETTERS_AT = 1.45;
const GO_AT = 1.5;
const FONT_WAIT_MS = 1500;

export default function DepartIntro({ children }: { children: React.ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const { hasPlayedIntro, markIntroPlayed } = useImmersion();

  // Le lien « suivez la course » défile en douceur (Lenis) au lieu de sauter
  useEffect(() => {
    const link = sectionRef.current?.querySelector<HTMLAnchorElement>('[data-anim="anchor-link"]');
    if (!link) return;
    const onClick = (event: MouseEvent) => {
      const target = document.querySelector<HTMLElement>(link.hash);
      if (!target) return;
      event.preventDefault();
      scrollToTarget(target, { offset: -64 });
    };
    link.addEventListener("click", onClick);
    return () => link.removeEventListener("click", onClick);
  }, []);

  useGSAP(
    () => {
      const section = sectionRef.current;
      const skipButton = skipRef.current;
      if (!section || !skipButton) return;

      const q = <T extends Element>(selector: string) => gsap.utils.toArray<T>(selector, section);
      const [text] = q<HTMLElement>('[data-anim="text"]');
      const [glow] = q<HTMLElement>("[data-h1-glow]");
      const [lights] = q<HTMLElement>('[data-anim="lights"]');
      const lightDots = q<HTMLElement>('[data-anim="light"]');
      const [go] = q<HTMLElement>('[data-anim="go"]');
      const [wheelSlide] = q<HTMLElement>('[data-anim="wheel-slide"]');
      const [wheelIntro] = q<HTMLElement>('[data-anim="wheel-intro"]');
      const [wheelSpin] = q<HTMLElement>('[data-anim="wheel-spin"]');
      const [trail] = q<HTMLElement>('[data-anim="trail"]');
      // Le contour du logo vit dans l'en-tête, hors de la scène
      const outline = document.querySelector<SVGSVGElement>("[data-logo-outline]");
      const outlineRect = outline?.querySelector<SVGRectElement>("[data-logo-outline-rect]");

      if (!text || !glow || !lights || !go || !wheelSlide || !wheelIntro || !wheelSpin || !trail) return;

      const mm = gsap.matchMedia();
      let cancelled = false;
      const cleanups: Array<() => void> = [];

      // Les deux conditions sont déclarées : matchMedia n'exécute la fonction que si au moins une est vraie
      mm.add({ reduce: "(prefers-reduced-motion: reduce)", motion: "(prefers-reduced-motion: no-preference)" }, (ctx) => {
        const isStatic = ctx.conditions?.reduce || getDeviceTier() === "static";

        // Niveau static : H1 allumé, roue fixe, feux absents, aucun effet au défilement
        if (isStatic) {
          gsap.set(glow, { opacity: 1 });
          gsap.set(lights, { display: "none" });
          return;
        }

        // ----- Effet au défilement (sans épinglage) -----
        const scrollTl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: section, start: "top top", end: "bottom top", scrub: 0.5 },
        });
        scrollTl
          .to(text, { yPercent: -15, opacity: 0.6 }, 0)
          .to(wheelSlide, { xPercent: 150 }, 0)
          .to(wheelSpin, { rotation: "+=360" }, 0);

        void document.fonts.ready.then(() => {
          if (!cancelled) ScrollTrigger.refresh();
        });

        // ----- Intro, une seule fois par session -----
        const alreadyScrolled = window.scrollY > 8;
        if (hasPlayedIntro() || alreadyScrolled || window.location.hash) {
          gsap.to(glow, { opacity: 1, duration: 0.4, ease: "power1.out" });
          return;
        }

        let finished = false;
        let finish: () => void = () => {};
        let timeline: gsap.core.Timeline | null = null;

        // Première interaction : on termine l'intro tout de suite (Tab reste libre pour atteindre « Passer l'intro »)
        const onInteract = (event: Event) => {
          if (event instanceof KeyboardEvent && ["Tab", "Shift"].includes(event.key)) return;
          if (timeline) timeline.progress(1);
          else finish();
        };
        const interactionEvents = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
        interactionEvents.forEach((name) => window.addEventListener(name, onInteract, { passive: true }));
        skipButton.hidden = false;

        let splitRevert: (() => void) | null = null;
        finish = () => {
          if (finished) return;
          finished = true;
          interactionEvents.forEach((name) => window.removeEventListener(name, onInteract));
          skipButton.hidden = true;
          splitRevert?.();
          gsap.killTweensOf(outline ? [glow, lights, outline] : [glow, lights]);
          gsap.set(glow, { opacity: 1 });
          gsap.set(lights, { opacity: 0 });
          if (outline) gsap.set(outline, { opacity: 0 });
          markIntroPlayed();
        };
        cleanups.push(() => {
          interactionEvents.forEach((name) => window.removeEventListener(name, onInteract));
          skipButton.hidden = true;
        });
        const onSkipClick = () => onInteract(new Event("click"));
        skipButton.addEventListener("click", onSkipClick);
        cleanups.push(() => skipButton.removeEventListener("click", onSkipClick));

        // Chargement différé de SplitText / DrawSVG, et attente (bornée) des polices pour un découpage exact
        const fontsReady = Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
        ]);
        void Promise.all([loadIntroPlugins(), fontsReady]).then(([{ SplitText }]) => {
          if (cancelled || finished) {
            if (!cancelled) finish();
            return;
          }
          ctx.add(() => {
            // Contour du logo : on mesure le cartouche une fois pour l'intro
            if (outline && outlineRect) {
              const box = outline.getBoundingClientRect();
              outlineRect.setAttribute("width", String(Math.max(0, box.width - 2)));
              outlineRect.setAttribute("height", String(Math.max(0, box.height - 2)));
            }

            // Calque néon : lettres en ligne, allumées une à une (opacité seulement). autoSplit redécoupe au redimensionnement.
            const split = SplitText.create(glow, {
              type: "chars",
              charsClass: "h1-char",
              aria: "none",
              autoSplit: true,
              onSplit: (self: { chars: Element[] }) => {
                gsap.set(glow, { opacity: 1 });
                return gsap.fromTo(
                  self.chars,
                  { opacity: 0 },
                  { opacity: 1, duration: 0.15, ease: "none", stagger: { amount: 0.6 }, delay: LETTERS_AT },
                );
              },
            });
            splitRevert = () => split.revert();

            const tl = gsap.timeline({ onComplete: finish });
            timeline = tl;

            // Contour du logo : tracé puis scintillement
            if (outline && outlineRect) {
              tl.set(outline, { opacity: 1 }, 0)
                .fromTo(outlineRect, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.6, ease: "power2.out" }, 0)
                .to(outline, { keyframes: { opacity: [1, 0.45, 1, 0.7, 1] }, duration: 0.5, ease: "none" }, 0.6)
                .to(outline, { opacity: 0, duration: 0.3 }, 1.9);
            }

            // Feux 3 - 2 - 1 puis GO
            tl.set(lights, { opacity: 1 }, 0.2);
            lightDots.forEach((dot, i) => tl.to(dot, { opacity: 1, duration: 0.1 }, 0.3 + i * 0.4));
            tl.to(go, { opacity: 1, duration: 0.1 }, GO_AT)
              .to(lights, { scale: 1.12, duration: 0.15, yoyo: true, repeat: 1, transformOrigin: "100% 50%" }, GO_AT)
              .to(lights, { opacity: 0, duration: 0.3 }, 1.9);

            // Roue : démarre en tournant, puis s'élance vers sa place avec une traînée
            tl.fromTo(wheelSpin, { rotation: 0 }, { rotation: 240, duration: GO_AT, ease: "power1.in" }, 0)
              .fromTo(wheelIntro, { xPercent: -18 }, { xPercent: 0, duration: 0.7, ease: "power3.out" }, GO_AT)
              .to(wheelSpin, { rotation: "+=540", duration: 0.7, ease: "power3.out" }, GO_AT)
              .fromTo(trail, { scaleX: 0, opacity: 0.9 }, { scaleX: 1, duration: 0.25, ease: "power2.out" }, GO_AT)
              .to(trail, { opacity: 0, duration: 0.45 }, GO_AT + 0.15);

            // Durée totale de l'intro
            tl.to({}, { duration: 0.001 }, INTRO_DURATION);
          });
        });
      });

      return () => {
        cancelled = true;
        cleanups.forEach((fn) => fn());
        mm.revert();
      };
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      id="depart"
      aria-labelledby="titre-accueil"
      className="relative scroll-mt-16 overflow-x-clip"
    >
      <button
        ref={skipRef}
        type="button"
        hidden
        className="fixed bottom-4 right-4 z-50 inline-flex min-h-11 items-center rounded-full border border-neon bg-bg px-4 text-sm font-semibold text-text hover:bg-neon hover:text-on-neon"
      >
        Passer l&apos;intro
      </button>
      {children}
    </section>
  );
}
