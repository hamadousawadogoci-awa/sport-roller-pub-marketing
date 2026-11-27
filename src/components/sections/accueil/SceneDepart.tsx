// Scène 1 — LA LIGNE DE DÉPART. Tout le texte est rendu côté serveur ; DepartIntro (client) ne fait
// qu'animer des calques décoratifs par-dessus (calque néon du H1, feux, roue).
import CommunesMarquee from "./CommunesMarquee";
import DepartIntro from "./DepartIntro";
import WheelIllustration from "./WheelIllustration";
import UniverseSwitcher from "@/components/layout/UniverseSwitcher";

const TITLE = "Visibilité terrain & roller dans tous les quartiers d'Abidjan et partout en Côte d'Ivoire";
// Le calque néon reprend exactement la typographie du H1 pour se superposer lettre à lettre
const titleTypography = "font-display text-4xl leading-[1.05] tracking-[0.02em] sm:text-6xl lg:text-7xl";

function StartLights() {
  return (
    <div aria-hidden="true" data-anim="lights" className="flex items-center gap-2 opacity-0">
      {[0, 1, 2].map((i) => (
        <span key={i} className="relative block size-3.5 rounded-full bg-asphalt-edge ring-1 ring-neon-dim lg:size-5">
          <span data-anim="light" className="absolute inset-0 rounded-full bg-neon opacity-0 shadow-neon" />
        </span>
      ))}
      <span data-anim="go" className="ml-1 font-display text-2xl leading-none text-neon opacity-0 lg:text-3xl">
        GO
      </span>
    </div>
  );
}

export default function SceneDepart() {
  return (
    <DepartIntro>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_85%_35%,var(--glow-neon-soft),transparent)]"
      />
      <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 sm:pt-10 lg:pb-16 lg:pt-14">
        <div data-anim="text" className="relative z-10 lg:max-w-[44rem]">
          <div className="flex min-h-7 items-center justify-between gap-4">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">Abidjan · Côte d&apos;Ivoire</p>
            <StartLights />
          </div>

          <div className="relative mt-3">
            <h1 id="titre-accueil" className={`${titleTypography} text-text`}>
              {TITLE}
            </h1>
            <div
              aria-hidden="true"
              data-h1-glow
              className={`${titleTypography} text-glow pointer-events-none absolute inset-0 opacity-0`}
            >
              {TITLE}
            </div>
          </div>

          <div className="mt-4">
            <CommunesMarquee />
          </div>

          <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-muted sm:text-base">
            Publicité terrain et street marketing. Cours de roller à domicile ou en groupe.
          </p>

          <div className="mt-5">
            <UniverseSwitcher variant="compact" />
          </div>

          <p className="mt-2">
            <a
              href="#glisse"
              data-anim="anchor-link"
              className="inline-flex min-h-11 items-center gap-2 text-sm text-muted transition-colors hover:text-neon"
            >
              ou suivez la course <span aria-hidden="true">↓</span>
            </a>
          </p>
        </div>

        <WheelIllustration />
      </div>
    </DepartIntro>
  );
}
