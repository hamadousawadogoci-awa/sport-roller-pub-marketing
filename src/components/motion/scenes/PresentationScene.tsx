// Scène 2 (5-12 s) : titre de l'accueil, mot par mot, réparti sur la colonne gauche puis la colonne droite.
import { entreprise } from "@/content/contact";
import { LEFT_COL, q, q1, RIGHT_COL, SCENE_CLASS, showScene, slideIn, slideOut, type BuildArgs } from "../motion-anim";

// Titre H1 de l'accueil (CLAUDE.md §8 bis), coupé en deux colonnes
const LEFT_WORDS = "Visibilité terrain & roller".split(" ");
const RIGHT_WHITE = "dans tous les quartiers d'Abidjan".split(" ");
const RIGHT_NEON = "et partout en Côte d'Ivoire".split(" ");

function Words({ words, className }: { words: string[]; className: string }) {
  return (
    <>
      {words.map((word, i) => (
        <span key={`${word}-${i}`}>
          <span data-word className={`inline-block ${className}`}>
            {word}
          </span>{" "}
        </span>
      ))}
    </>
  );
}

export default function PresentationScene() {
  return (
    <section data-scene="intro" aria-label="Présentation" className={SCENE_CLASS}>
      <h1 className="sr-only">
        Visibilité terrain &amp; roller dans tous les quartiers d&apos;Abidjan et partout en Côte d&apos;Ivoire
      </h1>
      <div aria-hidden="true">
        <div data-col="left" className={`${LEFT_COL} top-[250px]`}>
          <p
            data-eyebrow
            className="mb-8 font-sans text-[26px] font-semibold uppercase tracking-[0.18em] text-neon-soft"
          >
            {entreprise.nom}
          </p>
          <p className="font-display text-[128px] uppercase leading-[0.95] text-text">
            <Words words={LEFT_WORDS} className="" />
          </p>
        </div>
        <div data-col="right" className={`${RIGHT_COL} top-[250px]`}>
          <p className="font-display text-[100px] uppercase leading-[0.98] text-text">
            <Words words={RIGHT_WHITE} className="" />
            <Words words={RIGHT_NEON} className="text-neon" />
          </p>
        </div>
      </div>
    </section>
  );
}

export function buildPresentation({ tl, stage, start, end, reduce }: BuildArgs) {
  const scene = stage.querySelector<HTMLElement>('[data-scene="intro"]');
  if (!scene) return;
  showScene(tl, scene, start, end);
  const eyebrow = q1(scene, "[data-eyebrow]");
  const leftWords = q(scene, '[data-col="left"] [data-word]');
  const rightWords = q(scene, '[data-col="right"] [data-word]');

  slideIn(tl, eyebrow, "left", start + 0.15, reduce, { duration: 0.6, distance: 400 });

  // Mots un par un, dans l'ordre de lecture (gauche puis droite)
  [...leftWords, ...rightWords].forEach((word, k) => {
    const at = start + 0.45 + k * 0.3;
    if (reduce) tl.fromTo(word, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "none" }, at);
    else tl.fromTo(word, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, at);
  });

  // Sortie vers les bords extérieurs
  slideOut(tl, [eyebrow, ...leftWords], "left", end - 0.55, reduce, { distance: 400, stagger: 0.02 });
  slideOut(tl, rightWords, "right", end - 0.55, reduce, { distance: 400, stagger: 0.02 });
}
