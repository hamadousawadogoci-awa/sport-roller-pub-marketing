"use client";

// Moteur des apparitions au défilement (voir src/components/ui/Reveal.tsx). Monté une fois dans le layout du site.
// Principes :
//  - rien n'est masqué dans le HTML du serveur : on ne cache un élément qu'après l'hydratation, et seulement s'il est
//    encore sous la ligne de flottaison (ce qui est déjà visible n'est jamais touché : pas de clignotement, pas de LCP dégradé) ;
//  - uniquement transform et opacity ; le masque des mots a une taille fixe : aucun décalage de mise en page ;
//  - aucune animation si le mouvement est réduit ou si le niveau d'immersion est « static » (même règle que la variante calm) ;
//  - sur mobile (< 768 px) : titres presque d'un bloc et montées plus courtes ;
//  - l'accueil a ses propres animations : il est ignoré, comme tout bloc placé dans un élément [data-calm] ou [data-no-reveal].
import { usePathname } from "next/navigation";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { getDeviceTier } from "@/lib/device-tier";

const START = "top 85%";
const EASE = "power3.out";

type Motion = { mobile: boolean };

function belowFold(el: Element) {
  const rect = el.getBoundingClientRect();
  return rect.height > 0 && rect.top > window.innerHeight * 0.85;
}

function skipped(el: Element) {
  return el.closest("[data-calm], [data-no-reveal]") !== null;
}

function armTitle(el: HTMLElement, { mobile }: Motion) {
  const words = el.querySelectorAll<HTMLElement>(".reveal-word");
  if (words.length === 0 || skipped(el) || !belowFold(el)) return;
  gsap.set(words, { yPercent: mobile ? 70 : 110, opacity: 0 });
  const stagger = mobile ? 0.015 : Math.min(0.04, 0.3 / Math.max(words.length - 1, 1));
  ScrollTrigger.create({
    trigger: el,
    start: START,
    once: true,
    onEnter: () =>
      gsap.to(words, { yPercent: 0, opacity: 1, duration: mobile ? 0.45 : 0.55, ease: EASE, stagger, clearProps: "transform,opacity" }),
  });
}

function armBlock(el: HTMLElement, { mobile }: Motion, stagger: boolean) {
  if (skipped(el) || !belowFold(el)) return;
  const items = stagger ? Array.from(el.children) : [el];
  if (items.length === 0) return;
  const step = items.length > 1 ? Math.min(0.06, 0.4 / (items.length - 1)) : 0;
  gsap.set(items, { y: mobile ? 12 : 22, opacity: 0 });
  ScrollTrigger.create({
    trigger: el,
    start: START,
    once: true,
    onEnter: () =>
      gsap.to(items, { y: 0, opacity: 1, duration: mobile ? 0.45 : 0.6, ease: "power2.out", stagger: step, clearProps: "transform,opacity" }),
  });
}

/** Blocs d'une section : ses enfants, sauf les titres (animés à part) ; on descend dans les conteneurs qui en contiennent. */
function sectionBlocks(parent: Element, depth = 0): HTMLElement[] {
  const blocks: HTMLElement[] = [];
  for (const child of Array.from(parent.children)) {
    if (!(child instanceof HTMLElement)) continue;
    if (child.matches("script, style, [data-reveal], [data-no-reveal]")) continue;
    if (child.querySelector("[data-reveal]") && depth < 2) {
      blocks.push(...sectionBlocks(child, depth + 1));
    } else {
      blocks.push(child);
    }
  }
  return blocks;
}

export default function RevealDriver() {
  const pathname = usePathname();

  useGSAP(
    () => {
      if (pathname === "/" || getDeviceTier() === "static") return;
      const root = document.getElementById("contenu");
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add({ motion: "(prefers-reduced-motion: no-preference)", mobile: "(max-width: 767px)" }, (context) => {
        const conditions = context.conditions as { motion?: boolean; mobile?: boolean } | undefined;
        if (!conditions?.motion) return;
        const motion: Motion = { mobile: Boolean(conditions.mobile) };
        const armed = new WeakSet<Element>();

        const arm = (el: HTMLElement, fn: () => void) => {
          if (armed.has(el)) return;
          armed.add(el);
          fn();
        };

        const scan = () => {
          root.querySelectorAll<HTMLElement>('[data-reveal="title"]').forEach((el) => arm(el, () => armTitle(el, motion)));
          root.querySelectorAll<HTMLElement>('[data-reveal="fade"], [data-reveal="stagger"]').forEach((el) =>
            arm(el, () => armBlock(el, motion, el.dataset.reveal === "stagger")),
          );
          root.querySelectorAll<HTMLElement>('[data-reveal="section"]').forEach((section) => {
            for (const block of sectionBlocks(section)) {
              // Une liste est animée élément par élément
              arm(block, () => armBlock(block, motion, block.matches("ul, ol")));
            }
          });
        };

        scan();

        // Contenu qui arrive plus tard (Suspense, rendu client) : on arme seulement les nouveaux éléments
        let frame = 0;
        const observer = new MutationObserver(() => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => context.add?.(scan));
        });
        observer.observe(root, { childList: true, subtree: true });

        return () => {
          cancelAnimationFrame(frame);
          observer.disconnect();
        };
      });

      return () => mm.revert();
    },
    { dependencies: [pathname], revertOnUpdate: true },
  );

  return null;
}
