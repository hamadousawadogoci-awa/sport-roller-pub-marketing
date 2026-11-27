// Types et contexte partagés entre ThreeSlot, SceneCanvas et les scènes (aucune dépendance à three : léger).
import { createContext, useContext } from "react";

export type SceneName = "wheel" | "roller";

/** Propriétés reçues par chaque scène chargée dans SceneCanvas. */
export type SceneProps = {
  /** Élément du DOM dont les propriétés GSAP (rotation) pilotent la scène : la même timeline que le repli SVG. */
  driver: HTMLElement | null;
  /** À appeler une fois la première image rendue (déclenche le fondu SVG vers canvas). */
  onReady: () => void;
};

/** Permet à une scène de signaler qu'elle s'anime : SceneCanvas passe alors en rendu continu (puis revient à la demande). */
export type SceneActivity = { ping: () => void };

export const SceneActivityContext = createContext<SceneActivity>({ ping: () => {} });

export function useSceneActivity(): SceneActivity {
  return useContext(SceneActivityContext);
}
