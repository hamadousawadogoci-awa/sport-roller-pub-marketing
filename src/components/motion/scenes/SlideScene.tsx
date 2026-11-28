// Scène « liste » générique (prestations, roller) : un élément à la fois, média dans une colonne,
// texte dans l'autre, en alternance. Numéro façon tableau de score, entrée en glisse, sortie rapide.
// Le média et le texte glissent depuis le bord extérieur de l'écran : jamais à travers la colonne vidéo.
import type { ReactNode } from "react";
import { getSlot, type MotionSceneId } from "../motion-timeline";
import { LEFT_COL, q, q1, RIGHT_COL, SCENE_CLASS, showScene, slideIn, slideOut, type BuildArgs, type Side } from "../motion-anim";

export type SlideItem = {
  id: string;
  title: string;
  /** Texte court ; absent = titre seul (rien n'est inventé) */
  text?: string;
  media: ReactNode;
};

type SlideSceneProps = { sceneId: MotionSceneId; label: string; tag: string; items: readonly SlideItem[] };

const pad = (n: number) => String(n).padStart(2, "0");

/** Média à gauche pour les éléments pairs (0, 2, …), à droite pour les impairs. */
export const mediaSideOf = (index: number): Side => (index % 2 === 0 ? "left" : "right");

export default function SlideScene({ sceneId, label, tag, items }: SlideSceneProps) {
  return (
    <section data-scene={sceneId} aria-label={label} className={SCENE_CLASS}>
      {items.map((item, i) => {
        const mediaLeft = mediaSideOf(i) === "left";
        return (
          <div key={item.id} data-item className="absolute inset-0">
            <div
              data-media
              className={`${mediaLeft ? LEFT_COL : RIGHT_COL} top-[160px] h-[760px] overflow-hidden rounded-[28px] border-2 border-neon bg-surface shadow-[0_0_40px_var(--glow-neon-soft)]`}
            >
              <div data-zoom className="size-full">
                {item.media}
              </div>
            </div>
            <div data-text-col className={`${mediaLeft ? RIGHT_COL : LEFT_COL} top-[160px] flex h-[760px] flex-col justify-center gap-7`}>
              <p data-part className="font-sans text-[24px] font-semibold uppercase tracking-[0.18em] text-neon-soft">
                {tag}
              </p>
              {/* Tableau de score : 01/07 */}
              <div
                data-part
                aria-label={`${i + 1} sur ${items.length}`}
                className="flex w-fit items-baseline gap-2 rounded-2xl border-2 border-neon bg-surface px-6 py-2 font-display leading-none shadow-[0_0_24px_var(--glow-neon-soft)]"
              >
                <span className="text-[110px] text-neon">{pad(i + 1)}</span>
                <span className="text-[56px] text-muted">/{pad(items.length)}</span>
              </div>
              <h2 data-part className="font-display text-[76px] uppercase leading-[0.95] text-text">
                {item.title}
              </h2>
              {item.text ? (
                <p data-part className="font-sans text-[30px] leading-[1.4] text-text">
                  {item.text}
                </p>
              ) : null}
            </div>
          </div>
        );
      })}
    </section>
  );
}

export function buildSlideScene({ tl, stage, start, end, reduce }: BuildArgs, sceneId: MotionSceneId, count: number) {
  const scene = stage.querySelector<HTMLElement>(`[data-scene="${sceneId}"]`);
  if (!scene) return;
  showScene(tl, scene, start, end);
  const itemEls = q(scene, "[data-item]");

  itemEls.forEach((item, i) => {
    const slot = getSlot(sceneId, i, count);
    const mediaSide = mediaSideOf(i);
    const textSide: Side = mediaSide === "left" ? "right" : "left";
    const media = q1(item, "[data-media]");
    const zoom = q1(item, "[data-zoom]");
    const parts = q(item, "[data-part]");
    const exitAt = slot.end - 0.45;

    slideIn(tl, media, mediaSide, slot.start + 0.1, reduce);
    slideIn(tl, parts, textSide, slot.start + 0.25, reduce, { stagger: 0.1 });
    // Lent zoom sur la photo pendant tout le créneau (transform seulement)
    if (!reduce) tl.fromTo(zoom, { scale: 1.02 }, { scale: 1.1, duration: slot.end - slot.start, ease: "none" }, slot.start);
    slideOut(tl, media, mediaSide, exitAt, reduce);
    slideOut(tl, parts, textSide, exitAt, reduce, { stagger: 0.04 });
  });
}
