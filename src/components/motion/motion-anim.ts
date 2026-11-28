// Outils communs aux scènes de la présentation motion : sélection, apparition de scène, glisses.
// Règle : on n'anime que transform (x, scale, skew, rotation) et opacity.
import { gsap } from "@/lib/gsap";

export type Side = "left" | "right";

export type BuildArgs = {
  tl: gsap.core.Timeline;
  stage: HTMLElement;
  start: number;
  end: number;
  /** prefers-reduced-motion : simples fondus, sans déplacement ni rotation */
  reduce: boolean;
};

/** Calque d'une scène : invisible tant que la chronologie ne l'affiche pas (autoAlpha), jamais cliquable sauf les liens. */
export const SCENE_CLASS = "invisible pointer-events-none absolute inset-0 [&_a]:pointer-events-auto";

/** Colonnes de contenu : de part et d'autre de la colonne vidéo (656 à 1264), avec une marge. */
export const LEFT_COL = "absolute left-[80px] w-[512px]";
export const RIGHT_COL = "absolute left-[1328px] w-[512px]";

export function q<T extends HTMLElement = HTMLElement>(scope: Element, selector: string): T[] {
  return gsap.utils.toArray<T>(selector, scope);
}

/** Affiche la scène à `start` et la masque à `end` (end = null : reste affichée). */
export function showScene(tl: gsap.core.Timeline, scene: Element, start: number, end: number | null) {
  tl.fromTo(scene, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.001, ease: "none" }, start);
  if (end !== null) {
    tl.fromTo(scene, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.001, ease: "none", immediateRender: false }, end - 0.001);
  }
}

type MoveOptions = { duration?: number; stagger?: number; distance?: number };

/** Entrée en glisse depuis le bord extérieur de l'écran (jamais à travers la colonne vidéo). */
export function slideIn(
  tl: gsap.core.Timeline,
  targets: gsap.TweenTarget,
  side: Side,
  at: number,
  reduce: boolean,
  { duration = 0.7, stagger = 0, distance = 640 }: MoveOptions = {},
) {
  const dir = side === "left" ? -1 : 1;
  if (reduce) {
    tl.fromTo(targets, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", stagger }, at);
    return;
  }
  tl.fromTo(
    targets,
    { x: dir * distance, skewX: dir * 8, opacity: 0 },
    { x: 0, skewX: 0, opacity: 1, duration, ease: "power3.out", stagger },
    at,
  );
}

/** Sortie rapide vers le bord extérieur. */
export function slideOut(
  tl: gsap.core.Timeline,
  targets: gsap.TweenTarget,
  side: Side,
  at: number,
  reduce: boolean,
  { duration = 0.4, stagger = 0, distance = 640 }: MoveOptions = {},
) {
  const dir = side === "left" ? -1 : 1;
  if (reduce) {
    tl.fromTo(targets, { opacity: 1 }, { opacity: 0, duration: 0.4, ease: "none", stagger, immediateRender: false }, at);
    return;
  }
  tl.fromTo(
    targets,
    { x: 0, skewX: 0, opacity: 1 },
    { x: dir * distance, skewX: -dir * 8, opacity: 0, duration, ease: "power3.in", stagger, immediateRender: false },
    at,
  );
}

/** Un seul élément attendu : erreur claire si le balisage et la chronologie ne correspondent plus. */
export function q1<T extends HTMLElement = HTMLElement>(scope: Element, selector: string): T {
  const el = scope.querySelector<T>(selector);
  if (!el) throw new Error(`Élément introuvable dans la scène : ${selector}`);
  return el;
}
