// Scène 1 — LA LIGNE DE DÉPART. Tout le texte est rendu côté serveur ; DepartScroll (client) ne fait
// qu'ajouter l'effet au défilement.
import CommunesMarquee from "./CommunesMarquee";
import DepartScroll from "./DepartScroll";
import HeroBackdrop from "./hero/HeroBackdrop";
import HeroMotion from "./hero/HeroMotion";
import "./hero/hero.css";
import WheelIllustration from "./WheelIllustration";
import UniverseSwitcher from "@/components/layout/UniverseSwitcher";
import { heroTitleVariants } from "@/content/hero";

const TITLE = "Visibilité terrain & roller dans tous les quartiers d'Abidjan et partout en Côte d'Ivoire";
const titleTypography = "font-display text-[2rem] leading-[1.05] tracking-[0.02em] sm:text-6xl lg:text-7xl";
// Partie changeante : plus petite que la partie fixe, qui reste le plus grand élément affiché (LCP)
const variantTypography = "mt-3 text-2xl text-text [text-shadow:none] sm:text-3xl lg:text-4xl";

export default function SceneDepart() {
  return (
    <DepartScroll>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_85%_35%,var(--glow-neon-soft),transparent)]"
      />
      <HeroBackdrop />
      <HeroMotion />
      <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 sm:pt-10 lg:pb-16 lg:pt-14">
        <div data-anim="text" className="relative z-10 lg:max-w-[44rem]">
          <p className="flex min-h-7 items-center text-xs font-semibold uppercase tracking-[0.25em] text-muted">
            Abidjan · Côte d&apos;Ivoire
          </p>

          <h1 id="titre-accueil" className={`mt-3 ${titleTypography} text-glow`}>
            <span className="block">{TITLE}</span>{" "}
            {/* Toutes les phrases sont dans le HTML ; une seule est visible et lue (aria-hidden sur les autres) */}
            <span className={`hero-variants ${variantTypography}`}>
              {heroTitleVariants.map((variant, index) => (
                <span key={variant} className="hero-variant" data-state={index === 0 ? "active" : "idle"} aria-hidden={index !== 0}>
                  {variant}{" "}
                </span>
              ))}
            </span>
          </h1>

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
    </DepartScroll>
  );
}
