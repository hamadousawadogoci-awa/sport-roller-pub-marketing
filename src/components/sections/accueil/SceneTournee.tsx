// Scène 4 — LA TOURNÉE DANS ABIDJAN. Balisage rendu côté serveur : titre, paragraphe, liste des 13 communes
// (vrais liens vers /zones/[commune]) et boutons. Le plan (SVG), le bandeau « Prochain arrêt » et le marqueur
// sont décoratifs (aria-hidden). Sans JavaScript ou en mouvement réduit : tracé entièrement dessiné,
// toutes les stations allumées, marqueur à l'arrivée, pas d'épinglage (variante `calm:`).
// Conteneur de hauteur fixe + scène sticky : charger l'animation plus tard ne décale rien.
// À chaque arrêt la carte photo avance comme une pellicule (décorative, aria-hidden) ; en composition fixe,
// elle est remplacée par une grille des 13 communes.
import Link from "next/link";
import CartePhotoCommune from "./CartePhotoCommune";
import CartePellicule from "./CartePellicule";
import CommunesStrip from "./CommunesStrip";
import TourneeAnimator from "./TourneeAnimator";
import Button from "@/components/ui/Button";
import { communeHref, communes } from "@/content/communes";
import {
  LAGOON_PATH,
  MAP_HEIGHT,
  MAP_WIDTH,
  ROUTE_PATH,
  SEA_PATH,
  stations,
} from "@/content/carte-abidjan";

const last = stations[stations.length - 1] ?? { x: 0, y: 0 };

/** Décalage de l'étiquette par rapport à la station (unités du plan). */
function labelProps(
  side: (typeof stations)[number]["labelSide"],
  x: number,
  y: number,
) {
  switch (side) {
    case "left":
      return { x: x - 22, y: y + 9, textAnchor: "end" as const };
    case "right":
      return { x: x + 22, y: y + 9, textAnchor: "start" as const };
    case "top":
      return { x, y: y - 24, textAnchor: "middle" as const };
    case "bottom":
      return { x, y: y + 42, textAnchor: "middle" as const };
  }
}

export default function SceneTournee() {
  return (
    <TourneeAnimator>
      {/* Seule la scène épinglée vit dans les 250/300 svh ; la liste de liens suit, en défilement normal */}
      <div
        data-anim="track"
        className="h-[700svh] md:h-[800svh] short:h-auto calm:h-auto"
      >
        <div
          data-anim="stage"
          className="sticky top-0 flex h-svh flex-col overflow-clip bg-asphalt short:static short:h-auto short:pb-8 calm:static calm:h-auto calm:pb-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_55%,var(--glow-neon-soft),transparent)]"
          />

          <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col px-4 pb-[4.5rem] pt-[4.75rem] sm:px-6 md:grid md:grid-cols-[5fr_7fr] md:grid-rows-[auto_minmax(0,1fr)] md:gap-x-10 md:pb-6 md:pt-24 short:flex short:flex-col short:pb-0 short:pt-10 calm:flex calm:flex-col calm:pb-0 calm:pt-16">
            <div className="md:col-start-1 md:row-start-1">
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
            {/* Plan schématique */}
            <div className="relative mt-2 min-h-0 flex-1 overflow-clip md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 short:h-[70svh] short:flex-none calm:overflow-visible calm:flex-none">
              <div data-anim="map-wrap" className="absolute inset-0 calm:static">
              <svg
                viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                aria-hidden="true"
                focusable="false"
                className="mx-auto h-full w-auto max-w-full short:h-full calm:h-auto calm:w-full calm:max-w-md"
              >
                <path d={SEA_PATH} className="fill-track" />
                <path
                  d={LAGOON_PATH}
                  className="fill-surface stroke-asphalt-edge"
                  strokeWidth={3}
                />
                <text
                  x={310}
                  y={633}
                  className="fill-muted"
                  fontSize={26}
                  fontStyle="italic"
                  letterSpacing={6}
                >
                  LAGUNE ÉBRIÉ
                </text>
                <text
                  x={30}
                  y={1060}
                  className="fill-muted"
                  fontSize={26}
                  fontStyle="italic"
                  letterSpacing={6}
                >
                  GOLFE DE GUINÉE
                </text>

                {/* Tracé : base éteinte, puis tracé néon dessiné au défilement */}
                <path
                  d={ROUTE_PATH}
                  fill="none"
                  className="stroke-asphalt-edge"
                  strokeWidth={14}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  id="tournee-route"
                  data-anim="route"
                  d={ROUTE_PATH}
                  fill="none"
                  className="stroke-neon"
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {stations.map(({ commune, x, y, labelSide }) => {
                  const label = labelProps(labelSide, x, y);
                  return (
                    <g key={commune.slug}>
                      <circle
                        cx={x}
                        cy={y}
                        r={15}
                        className="fill-bg stroke-neon-dim"
                        strokeWidth={5}
                      />
                      <circle
                        data-anim="station"
                        cx={x}
                        cy={y}
                        r={15}
                        className="fill-neon stroke-neon"
                        strokeWidth={5}
                      />
                      <text
                        {...label}
                        className="fill-text"
                        fontSize={38}
                        fontWeight={600}
                        stroke="var(--color-asphalt)"
                        strokeWidth={6}
                        paintOrder="stroke"
                      >
                        {commune.name}
                      </text>
                    </g>
                  );
                })}

                {/* Marqueur : un petit flyer. Placé à l'arrivée par défaut ; l'animation le retire de là pour le faire rouler. */}
                <g
                  data-anim="marker-pos"
                  transform={`translate(${last.x} ${last.y})`}
                >
                  <g data-anim="marker">
                    <circle r={26} className="fill-neon" opacity={0.25} />
                    <rect
                      x={-14}
                      y={-18}
                      width={28}
                      height={36}
                      rx={4}
                      className="stroke-asphalt" style={{ fill: "var(--color-flyer-yellow)" }}
                      strokeWidth={3}
                    />
                    <path
                      d="M-8 -9H8M-8 -2H8M-8 5H2"
                      className="stroke-asphalt"
                      strokeWidth={3}
                      strokeLinecap="round"
                    />
                  </g>
                </g>
              </svg>
              </div>
            </div>
            {/* Carte photo « pellicule ». Téléphone : sous le plan, à gauche du bouton WhatsApp. */}
            <div
              aria-hidden="true"
              data-anim="map-card"
              className="relative mr-[4.25rem] mt-2 h-28 shrink-0 md:col-start-1 md:row-start-2 md:mr-0 md:mt-4 md:h-[clamp(12rem,36svh,19rem)] md:max-w-md md:self-start short:hidden calm:hidden"
            >
              <CartePellicule />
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
