// Barre de commandes (mode normal uniquement) : Lecture/Pause, progression, temps, plein écran.
// Superposée en bas de l'écran, hors de la scène ; masquée après 2,5 s d'inactivité pendant la lecture.
import { MOTION_DURATION } from "./motion-timeline";

type MotionControlsProps = {
  visible: boolean;
  playing: boolean;
  time: number;
  isFullscreen: boolean;
  onToggle: () => void;
  onSeek: (seconds: number) => void;
  onFullscreen: () => void;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** mm:ss */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

/** Durée totale sans zéro initial : 1:37 */
const TOTAL_LABEL = `${Math.floor(MOTION_DURATION / 60)}:${pad(Math.floor(MOTION_DURATION % 60))}`;

const buttonClass =
  "inline-flex min-h-11 items-center rounded-full border border-neon bg-bg px-5 text-sm font-semibold text-text hover:bg-neon hover:text-on-neon";

export default function MotionControls({ visible, playing, time, isFullscreen, onToggle, onSeek, onFullscreen }: MotionControlsProps) {
  const current = formatTime(time);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center gap-x-4 gap-y-2 bg-gradient-to-t from-black/90 to-transparent px-4 pb-3 pt-8 transition-opacity duration-300 ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <input
        type="range"
        min={0}
        max={MOTION_DURATION}
        step={0.1}
        value={Math.min(time, MOTION_DURATION)}
        onChange={(event) => onSeek(Number(event.target.value))}
        aria-label="Progression de la présentation"
        aria-valuetext={`${current} sur ${TOTAL_LABEL}`}
        className="order-first h-6 w-full cursor-pointer accent-neon"
      />
      <button type="button" onClick={onToggle} className={buttonClass}>
        {playing ? "Pause" : "Lecture"}
      </button>
      <span className="font-sans text-sm tabular-nums text-text">
        {current} / {TOTAL_LABEL}
      </span>
      <button type="button" onClick={onFullscreen} className={`${buttonClass} ml-auto`}>
        {isFullscreen ? "Quitter le plein écran" : "Plein écran"}
      </button>
    </div>
  );
}
