// Scène 4 — LA TOURNÉE DANS ABIDJAN. Balisage rendu côté serveur : titre, paragraphe, liste des 13 communes
// (vrais liens vers /zones/[commune]) et boutons. Le chemin immersif (route 3D et panneaux, PosterRoute) et le
// bandeau « Prochain arrêt » sont décoratifs (aria-hidden). Mouvement réduit, écran bas ou sans JavaScript :
// pas d'épinglage ni de route, grille des 13 communes à la place (variantes `calm:` et `short:`).
// Conteneur de hauteur fixe + scène sticky : charger l'animation plus tard ne décale rien.
import Link from "next/link";
import CartePhotoCommune from "./CartePhotoCommune";
import PosterRoute from "./PosterRoute";
import CommunesStrip from "./CommunesStrip";
import TourneeAnimator from "./TourneeAnimator";
import Button from "@/components/ui/Button";
import { communeHref, communes } from "@/content/communes";
import { stations } from "@/content/carte-abidjan";

export default function SceneTournee() {
  return (
    <TourneeAnimator>
      {/* Seule la scène épinglée vit dans les 250/300 svh ; la liste de liens suit, en défilement normal */}
      <div
        data-anim="track"
        className="h-[900svh] md:h-[1000svh] short:h-auto calm:h-auto"
      >
        <div
          data-anim="stage"
          className="sticky top-0 flex h-svh flex-col overflow-clip bg-asphalt short:static short:h-auto short:pb-8 calm:static calm:h-auto calm:pb-8"
        >
          <PosterRoute />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_55%,var(--glow-neon-soft),transparent)]"
          />

          <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-[4.75rem] sm:px-6 md:pt-24 short:pt-10 calm:pt-16">
            <div className="md:max-w-[30rem]">
              <h2
              data-reveal="title"
                id="titre-tournee"
                className="text-[1.75rem] leading-none text-text sm:text-5xl lg:text-6xl"
              >
                Toute la ville,{" "}
                <span className="text-neon">quartier par quartier</span>
              </h2>
              <p data-anim="intro-text" className="mt-2 max-w-xl text-sm leading-relaxed text-text md:mt-3 md:text-base [@media(max-width:767px)_and_(max-height:759px)]:sr-only calm:not-sr-only">
                Nos équipes en roller font la tournée des 13 communes
                d&apos;Abidjan et de ses environs. Choisissez la vôtre dans la
                liste ci-dessous.
              </p>

              {/* Bandeau « Prochain arrêt » : les lignes sont superposées, l'animation allume celle de l'étape en cours */}
              <div
                aria-hidden="true"
                className="relative mt-3 h-9 shrink-0 overflow-clip rounded-full border border-asphalt-edge bg-surface md:mt-4 md:h-10 md:max-w-md"
              >
                {stations.map((station, index) => (
                  <p
                    key={station.commune.slug}
                    data-anim="banner"
                    className={`absolute inset-0 flex items-center gap-2 px-4 text-sm font-semibold text-text md:text-base ${
                      index === 0 ? "calm:opacity-0" : "opacity-0"
                    }`}
                  >
                    <span className="text-muted">Prochain arrêt :</span>
                    <span className="text-neon">{station.commune.name}</span>
                  </p>
                ))}
                <p
                  data-anim="banner"
                  className="absolute inset-0 flex items-center gap-2 px-4 text-sm font-semibold text-text opacity-0 calm:opacity-100 md:text-base"
                >
                  <span className="text-muted">Terminus :</span>
                  <span className="text-neon">toute la ville</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Photos des communes, sous la carte */}
      <CommunesStrip />

      {/* Composition fixe (mouvement réduit, écran bas, sans JavaScript) : grille des communes */}
      <ul
        aria-label="Nos communes en images"
        className="relative z-10 mx-auto hidden w-full max-w-7xl grid-cols-2 gap-3 bg-asphalt px-4 pt-2 sm:grid-cols-3 sm:px-6 lg:grid-cols-5 short:grid calm:grid"
      >
        {stations.map(({ commune }) => (
          <li key={commune.slug}>
            <CartePhotoCommune commune={commune} />
          </li>
        ))}
      </ul>

      {/* Liste réelle des communes : vrais liens, hors de la scène épinglée (toujours accessible et cliquable) */}
      <div className="relative z-10 mx-auto w-full max-w-7xl bg-asphalt px-4 pb-10 pt-6 sm:px-6 md:pb-14">
        <h3 className="sr-only">Communes desservies</h3>
        <ul className="flex flex-wrap gap-2">
          {communes.map((commune) => (
            <li key={commune.slug}>
              <Link
                href={communeHref(commune)}

                className="inline-flex min-h-11 items-center rounded-full border border-asphalt-edge bg-surface px-4 text-sm font-semibold text-text transition-colors hover:border-neon hover:text-neon"
              >
                {commune.name}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          Cocody couvre aussi Riviera, Angré, Deux-Plateaux et Saint-Jean.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button href="/pub/devis" size="lg">
            Demander un devis
          </Button>
          <Button href="/pub/zones" variant="outline" size="lg">
            Voir les zones
          </Button>
        </div>
      </div>
    </TourneeAnimator>
  );
}
