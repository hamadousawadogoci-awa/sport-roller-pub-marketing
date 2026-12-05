// Scène 6 — LE CHANGEMENT DE PISTE. Balisage rendu côté serveur : l'état par défaut (sans JS, mouvement réduit,
// écran bas) montre déjà le terrain d'entraînement, la rue est hors champ. L'animateur rejoue le glissement.
// Photos d'enfants en taille moyenne (charte : pas de grands visages d'enfants sans accord explicite).
import Link from "next/link";
import PisteAnimator from "./PisteAnimator";
import Button from "@/components/ui/Button";
import { getPublicCourses } from "@/server/public-content";

const PHOTOS = [1, 2, 3, 4, 5].map((n) => `/images/cours/enfant-roller-0${n}-640`);
const PHOTO_ALT = "Enfant équipé de rollers, casque et protections, pendant un cours de roller à Abidjan";

function Cones() {
  return (
    <svg viewBox="0 0 400 60" className="absolute bottom-[12%] left-1/2 w-[120%] -translate-x-1/2" aria-hidden="true" focusable="false">
      {[30, 110, 190, 270, 350].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i % 2 ? 14 : 0})`}>
          <path d="M-9 44 L0 8 L9 44 Z" className="fill-neon-mid" />
          <rect x="-13" y="44" width="26" height="5" rx="2" className="fill-neon-dim" />
        </g>
      ))}
    </svg>
  );
}

export default async function SceneCours() {
  const cours = await getPublicCourses();
  return (
    <PisteAnimator>
      {/* Transition : seule la scène sticky vit dans cette hauteur ; le contenu suit en défilement normal */}
      <div data-anim="track" className="h-[170svh] md:h-[200svh] short:h-auto calm:h-auto">
        <div className="sticky top-0 h-svh overflow-clip bg-asphalt short:static short:h-40 calm:static calm:h-40" aria-hidden="true">
          {/* Rue : asphalte et pointillés blancs (glisse à gauche) */}
          <div data-anim="street" className="absolute inset-y-0 left-[-100%] w-full bg-asphalt">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 [background-image:repeating-linear-gradient(90deg,#f5f5f5_0_48px,transparent_48px_112px)] opacity-70" />
          </div>
          {/* Terrain : sol vert-noir, lignes néon, plots (arrive par la droite) */}
          <div data-anim="field" className="absolute inset-0 bg-[linear-gradient(180deg,#07110a,#0a1a0d)]">
            <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(var(--color-neon-dim)_1px,transparent_1px),linear-gradient(90deg,var(--color-neon-dim)_1px,transparent_1px)] [background-size:64px_64px]" />
            <div className="absolute inset-x-[8%] inset-y-[18%] rounded-3xl border-2 border-neon-mid/70" />
            <Cones />
          </div>
          <div data-anim="tint" className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_50%,var(--glow-neon-soft),transparent)] opacity-100" />
          <div data-anim="title" className="absolute inset-0 flex items-center justify-center px-4">
            <p className="text-center font-display text-5xl leading-none text-text sm:text-7xl md:text-8xl">
              Changement <span className="text-neon">de piste</span>
            </p>
          </div>
        </div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-14 pt-10 sm:px-6 md:pb-20">
        <h2 id="titre-piste" data-reveal="title" className="text-[2.125rem] leading-none text-text sm:text-5xl md:text-6xl">
          Roller Training : <span className="text-neon">apprendre à glisser</span>
        </h2>
        <p data-anim="reveal" className="mt-3 max-w-xl text-sm leading-relaxed text-text md:text-base">
          Des cours de roller pour enfants et adultes, à domicile ou en groupe. Pour un cours à domicile, l&apos;adresse et la zone sont à
          renseigner : nous vérifions que votre quartier est desservi.
        </p>

        {/* Photos : carrousel natif sur mobile (3 photos), grille de 5 sur ordinateur */}
        <ul className="-mx-4 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0">
          {PHOTOS.map((src, i) => (
            <li key={src} data-anim="reveal" className={`w-[70vw] max-w-[280px] flex-none snap-center md:w-auto md:max-w-none ${i > 2 ? "max-md:hidden" : ""}`}>
              <picture>
                <source type="image/avif" srcSet={`${src}.avif`} />
                <img src={`${src}.webp`} alt={PHOTO_ALT} width={640} height={640} loading="lazy" decoding="async" className="aspect-square w-full rounded-2xl border border-asphalt-edge object-cover" />
              </picture>
            </li>
          ))}
        </ul>

        <h3 className="sr-only">Nos formules de cours</h3>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cours.map((c) => (
            <li key={c.slug} data-anim="reveal">
              <Link
                href={`/roller/cours#${c.slug}`}
                className="flex min-h-14 items-center rounded-2xl border border-asphalt-edge bg-surface px-4 py-3 font-semibold text-text transition-colors hover:border-neon hover:text-neon"
              >
                {c.nom}
              </Link>
            </li>
          ))}
        </ul>

        <div data-anim="reveal" className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button href="/roller/reservation" size="lg">Réserver un cours</Button>
          <Button href="/roller/cours" variant="outline" size="lg">Voir les cours</Button>
        </div>
      </div>
    </PisteAnimator>
  );
}
