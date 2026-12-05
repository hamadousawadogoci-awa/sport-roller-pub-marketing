// Scène 5 — LE TABLEAU DE SCORE. Rendu côté serveur sur les valeurs FINALES : sans JavaScript, le score est juste.
// Chaque chiffre est une colonne de 20 cases (0-9, 0-9) décalée en CSS sur le bon chiffre ; l'animateur la fait
// « rouler » de 0 à cette position. Les colonnes sont décoratives (aria-hidden), la valeur existe en texte (sr-only).
import ScoreAnimator from "./ScoreAnimator";
import { chiffres } from "@/content/chiffres";

const NBSP = " ";
const DIGITS = Array.from({ length: 20 }, (_, i) => i % 10);

function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })
    .format(value)
    .replace(/[  \s]/g, NBSP);
}

function Rolling({ value, suffix }: { value: number; suffix: string }) {
  const chars = formatNumber(value).split("");
  return (
    <span
      aria-hidden="true"
      className="flex items-baseline font-display text-5xl leading-none tabular-nums text-neon sm:text-6xl lg:text-6xl"
    >
      {chars.map((char, index) => {
        if (!/\d/.test(char))
          return (
            <span key={index} className="px-[0.06em]">
              {char === NBSP ? " " : char}
            </span>
          );
        const digit = Number(char);
        return (
          <span key={index} className="inline-block h-[1em] overflow-clip">
            <span
              data-anim="reel"
              data-digit={digit}
              className="block"
              // Position finale : un tour complet + le chiffre (20 cases → 5 % par case)
              style={{ transform: `translateY(-${(10 + digit) * 5}%)` }}
            >
              {DIGITS.map((d, i) => (
                <span key={i} className="block h-[1em]">
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
      {suffix && <span className="ml-1">{suffix}</span>}
    </span>
  );
}

export default function SceneScore() {
  return (
    <ScoreAnimator>
      <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 md:py-24">
        <h2
          id="titre-score" data-reveal="title"
          className="text-[2.125rem] leading-none text-text sm:text-5xl md:text-6xl"
        >
          Le tableau <span className="text-neon">de score</span>
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-text md:mt-3 md:text-base">
          Des années de terrain, des équipes mobilisables et des élèves formés :
          voici où en est la course.
        </p>

        <div data-reveal="band" className="ink-dark relative mt-6 overflow-clip rounded-2xl border border-asphalt-edge bg-bg p-4 md:mt-10 md:p-8">
          {/* Trame LED (points) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(circle,var(--color-asphalt-edge)_1.2px,transparent_1.6px)] [background-size:8px_8px]"
          />
          {/* Lueur du panneau : son opacité scintille à l'allumage */}
          <div
            aria-hidden="true"
            data-anim="glow"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_50%_50%,var(--glow-neon-soft),transparent)]"
          />
          <dl className="relative grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 md:gap-8">
            {chiffres.map((chiffre) => (
              <div
                key={chiffre.label}
                className={`flex flex-col-reverse gap-2 ${chiffre.value >= 1_000_000 ? "col-span-2 lg:col-span-1" : ""}`}
              >
                <dt className="text-sm font-semibold text-text md:text-base">
                  {chiffre.label}
                  {chiffre.aConfirmer && (
                    <span className="ml-2 rounded-full border border-asphalt-edge px-2 py-0.5 text-xs text-muted">
                      valeur à confirmer
                    </span>
                  )}
                </dt>
                <dd>
                  <span className="sr-only">
                    {formatNumber(chiffre.value)}
                    {chiffre.suffix}
                  </span>
                  <Rolling value={chiffre.value} suffix={chiffre.suffix} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </ScoreAnimator>
  );
}
