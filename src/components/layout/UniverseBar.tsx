"use client";

// Barre de piste persistante de l'accueil (storyboard §2.7).
//  - mobile : barre fixe en bas, deux moitiés PUB | ROLLER, celle de l'univers en cours est allumée ;
//  - ordinateur : rail vertical à droite avec un repère par scène ;
//  - fine ligne de progression avec une mini-roue (transform seulement).
// Visible après la scène 1, masquée à la scène 8. Les scènes 6 et 7 sont l'univers ROLLER.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { scrollToTarget } from "@/lib/lenis";

const SCENES = [
  { id: "depart", label: "Départ" },
  { id: "glisse", label: "La glisse" },
  { id: "services", label: "Les services" },
  { id: "tournee", label: "La tournée" },
  { id: "score", label: "Le score" },
  { id: "piste", label: "Les cours" },
  { id: "vitrine", label: "La boutique" },
  { id: "arrivee", label: "L'arrivée" },
] as const;

const ROLLER_FROM = 5; // index de la scène « piste »
const LAST = SCENES.length - 1;

export default function UniverseBar() {
  const [state, setState] = useState({ index: 0, visible: false });
  const lineRef = useRef<HTMLSpanElement>(null);
  const wheelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const sections = SCENES.map((s) => document.getElementById(s.id));
    if (sections.some((el) => !el)) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      const probe = window.innerHeight * 0.5;
      let index = 0;
      sections.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= probe) index = i;
      });
      const first = sections[0]!.getBoundingClientRect();
      const end = sections[LAST]!.getBoundingClientRect().top + window.scrollY;
      const total = Math.max(1, end - sections[0]!.offsetTop - window.innerHeight);
      const progress = Math.min(1, Math.max(0, (window.scrollY - (first.top + window.scrollY)) / total));
      if (lineRef.current) lineRef.current.style.transform = `scaleX(${progress})`;
      if (wheelRef.current) wheelRef.current.style.transform = `translateX(${progress * (lineRef.current?.parentElement?.clientWidth ?? 0)}px)`;
      const visible = index >= 1 && index < LAST;
      setState((prev) => (prev.index === index && prev.visible === visible ? prev : { index, visible }));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const roller = state.index >= ROLLER_FROM;
  const half = (active: boolean) =>
    `flex min-h-11 flex-1 items-center justify-center font-display text-xl tracking-widest transition-colors ${
      active ? "bg-neon/10 text-neon" : "text-muted"
    }`;

  return (
    <div
      aria-hidden={state.visible ? undefined : true}
      inert={!state.visible}
      className={`transition-opacity duration-300 calm:transition-none ${state.visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      {/* Mobile */}
      <nav
        aria-label="Choisir un univers"
        className="ink-dark fixed inset-x-0 bottom-0 z-30 border-t border-asphalt-edge bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="relative h-0.5 bg-asphalt-edge">
          <span ref={lineRef} className="absolute inset-0 origin-left scale-x-0 bg-neon" />
          <span
            ref={wheelRef}
            className="absolute -top-1 left-0 block size-2.5 rounded-full border border-neon bg-bg"
          />
        </div>
        <div className="flex h-14 divide-x divide-asphalt-edge">
          <Link href="/pub" prefetch={false} aria-current={!roller ? "true" : undefined} className={half(!roller)}>
            PUB
          </Link>
          <Link href="/roller" prefetch={false} aria-current={roller ? "true" : undefined} className={half(roller)}>
            ROLLER
          </Link>
        </div>
      </nav>

      {/* Ordinateur */}
      <nav
        aria-label="Progression de la course"
        className="ink-dark fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 md:flex"
      >
        <Link
          href="/pub"
          prefetch={false}
          className={`font-display text-sm tracking-widest ${!roller ? "text-neon" : "text-muted"} hover:text-neon`}
        >
          PUB
        </Link>
        <ol className="flex flex-col gap-1">
          {SCENES.map((scene, i) => (
            <li key={scene.id}>
              <button
                type="button"
                aria-label={scene.label}
                aria-current={state.index === i ? "step" : undefined}
                onClick={() => {
                  const el = document.getElementById(scene.id);
                  if (el) scrollToTarget(el);
                }}
                className="group flex min-h-6 items-center justify-end gap-2"
              >
                <span className="text-xs text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  {scene.label}
                </span>
                <span
                  className={`block rounded-full transition-transform ${
                    state.index === i ? "size-3 bg-neon shadow-neon" : "size-2 bg-asphalt-edge group-hover:bg-neon-mid"
                  }`}
                />
              </button>
            </li>
          ))}
        </ol>
        <Link
          href="/roller"
          prefetch={false}
          className={`font-display text-sm tracking-widest ${roller ? "text-neon" : "text-muted"} hover:text-neon`}
        >
          ROLLER
        </Link>
      </nav>
    </div>
  );
}
