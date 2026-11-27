// Instance Lenis partagée (créée par SmoothScroll). Vaut null en mouvement réduit ou avant le montage :
// dans ce cas le défilement natif prend le relais.
import type Lenis from "lenis";

let instance: Lenis | null = null;

export function setLenis(lenis: Lenis | null) {
  instance = lenis;
}

export function getLenis() {
  return instance;
}

/** Défile vers un élément ou une position, avec Lenis si disponible, sinon nativement. */
export function scrollToTarget(target: HTMLElement | number, options: { offset?: number } = {}) {
  if (instance) {
    instance.scrollTo(target, options);
    return;
  }
  const offset = options.offset ?? 0;
  const top = typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: top + offset });
}
