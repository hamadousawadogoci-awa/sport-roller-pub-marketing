// Assemble la timeline GSAP maîtresse (en pause) à partir de motion-timeline.ts.
// Elle n'avance jamais seule : le lecteur lui impose le temps de la vidéo (tl.time(video.currentTime)).
import { gsap } from "@/lib/gsap";
import { getScene, MOTION_DURATION } from "./motion-timeline";
import type { BuildArgs } from "./motion-anim";
import { buildEnd } from "./scenes/EndScene";
import { buildOpening } from "./scenes/OpeningScene";
import { buildPresentation } from "./scenes/PresentationScene";
import { buildRoller } from "./scenes/RollerScene";
import { buildServices } from "./scenes/ServicesScene";
import { buildZones } from "./scenes/ZonesScene";

export function buildMasterTimeline(stage: HTMLElement, reduce: boolean): gsap.core.Timeline {
  const tl = gsap.timeline({ paused: true, defaults: { overwrite: false } });
  const args = (id: Parameters<typeof getScene>[0]): BuildArgs => ({ tl, stage, reduce, ...getScene(id) });

  // La vidéo apparaît en fondu pendant l'ouverture (0 → 5 s), alors qu'elle joue déjà depuis t = 0
  const frame = stage.querySelector("[data-video-frame]");
  if (frame) tl.fromTo(frame, { opacity: 0 }, { opacity: 1, duration: getScene("opening").end, ease: "none" }, 0);

  buildOpening(args("opening"));
  buildPresentation(args("intro"));
  buildServices(args("services"));
  buildRoller(args("roller"));
  buildZones(args("zones"));
  buildEnd(args("end"));

  // Durée totale = durée de la vidéo
  tl.set({}, {}, MOTION_DURATION);
  return tl;
}
