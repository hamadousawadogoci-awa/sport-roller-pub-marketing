// Écran d'attente (l'autoplay avec son est bloqué : il faut un geste de l'utilisateur).
// - mode enregistrement : écran noir, logo et « Cliquer pour lancer » ; un clic n'importe où lance tout ;
// - mode normal : même fond avec un bouton « Lecture ».
import MotionLogo from "./MotionLogo";

type StartScreenProps = { record: boolean; onStart: () => void };

export default function StartScreen({ record, onStart }: StartScreenProps) {
  if (record) {
    return (
      <button
        type="button"
        onClick={onStart}
        aria-label="Cliquer pour lancer la présentation"
        className="fixed inset-0 z-50 flex cursor-none flex-col items-center justify-center gap-8 bg-black"
      >
        <MotionLogo size={200} />
        <span className="font-sans text-base text-muted">Cliquer pour lancer</span>
      </button>
    );
  }
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-black">
      <MotionLogo size={200} />
      <button
        type="button"
        onClick={onStart}
        className="inline-flex min-h-14 items-center rounded-full bg-neon px-10 font-display text-3xl uppercase tracking-wide text-on-neon shadow-neon"
      >
        Lecture
      </button>
    </div>
  );
}
