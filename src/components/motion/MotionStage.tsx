// Scène fixe 1920×1080 (16:9) : toutes les scènes, plus la vidéo dans la colonne centrale (656 → 1264 px).
// La vidéo est au-dessus des scènes : même par erreur, aucun texte ne peut la recouvrir.
// L'échelle (transform: scale) est posée par MotionPlayer pour tenir dans la fenêtre.
import { memo, type Ref } from "react";
import { MOTION_VIDEO, STAGE_HEIGHT, STAGE_WIDTH, VIDEO_COLUMN } from "./motion-timeline";
import EndScene from "./scenes/EndScene";
import OpeningScene from "./scenes/OpeningScene";
import PresentationScene from "./scenes/PresentationScene";
import RollerScene from "./scenes/RollerScene";
import ServicesScene from "./scenes/ServicesScene";
import ZonesScene from "./scenes/ZonesScene";

type MotionStageProps = {
  stageRef: Ref<HTMLDivElement>;
  videoRef: Ref<HTMLVideoElement>;
  /** Export : colonne vidéo transparente et sans vidéo (la vraie vidéo y est incrustée par ffmpeg). */
  render?: boolean;
};

function MotionStage({ stageRef, videoRef, render = false }: MotionStageProps) {
  return (
    <div
      ref={stageRef}
      data-stage
      className="absolute left-1/2 top-1/2 overflow-hidden bg-bg"
      // Masquée jusqu'au calcul de l'échelle (évite un éclair à taille réelle)
      style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, visibility: "hidden", transform: "translate(-50%, -50%) scale(0)" }}
    >
      {/* Lueurs d'ambiance statiques dans les colonnes latérales */}
      <div aria-hidden="true" className="absolute -left-40 top-1/2 size-[900px] -translate-y-1/2 bg-[radial-gradient(closest-side,var(--glow-neon-soft),transparent)] opacity-40" />
      <div aria-hidden="true" className="absolute -right-40 top-1/2 size-[900px] -translate-y-1/2 bg-[radial-gradient(closest-side,var(--glow-neon-soft),transparent)] opacity-40" />

      <OpeningScene />
      <PresentationScene />
      <ServicesScene />
      <RollerScene />
      <ZonesScene />
      <EndScene />

      {/* Colonne vidéo réservée : liseré néon fin et lueur douce */}
      <div
        data-video-frame
        className={`absolute top-0 z-20 shadow-[0_0_0_2px_var(--color-neon-soft),0_0_60px_var(--glow-neon-soft)] ${render ? "" : "bg-black"}`}
        style={{ left: VIDEO_COLUMN.x, width: VIDEO_COLUMN.width, height: STAGE_HEIGHT }}
      >
        {!render && <video
          ref={videoRef}
          src={MOTION_VIDEO.src}
          poster={MOTION_VIDEO.poster}
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-label="Présentation vidéo de Sport Roller Pub Marketing"
          className="size-full object-contain"
        />}
      </div>
    </div>
  );
}

export default memo(MotionStage);
