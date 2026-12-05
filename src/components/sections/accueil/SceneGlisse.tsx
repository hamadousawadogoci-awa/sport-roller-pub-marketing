// Scène 2 — LA GLISSE. Balisage rendu côté serveur ; GlisseAnimator (client) ne fait que charger l'animation
// quand la scène approche. Tout le texte (titre, paragraphe, 3 messages) est du vrai HTML ; les calques sont décoratifs.
// Le conteneur a une hauteur fixe (h-[250svh] / h-[180svh]) et la scène intérieure est collée en haut (sticky) :
// charger l'animation plus tard ne décale donc rien.
// Variante CSS `calm:` (voir globals.css) = mouvement réduit, sans JavaScript ou niveau static : composition fixe.
import GlisseAnimator from "./GlisseAnimator";
import { Skyline, StreetLamp } from "./GlisseDecor";
import RollerSkater from "./RollerSkater";
import HeroVideo, { type HeroVideoVariant } from "@/components/sections/HeroVideo";

const MESSAGES = [
  "Vos flyers remis en main propre",
  "Au cœur de la circulation",
  "Dans toutes les communes d'Abidjan",
] as const;

// Vidéo « rue » : poster = première image de la boucle (enchaînement sans saut)
const VIDEO_VARIANTS = [
  {
    src: "/media/optimise/video-3816-boucle-540.mp4",
    poster: {
      avif: "/media/optimise/video-3816-boucle-540-poster.avif",
      webp: "/media/optimise/video-3816-boucle-540-poster.webp",
    },
  },
  {
    media: "(min-width: 768px)",
    src: "/media/optimise/video-3816-boucle-paysage-720.mp4",
    poster: {
      avif: "/media/optimise/video-3816-boucle-paysage-720-poster.avif",
      webp: "/media/optimise/video-3816-boucle-paysage-720-poster.webp",
    },
  },
] as const satisfies readonly HeroVideoVariant[];

// Parallaxe : le calque « mobilier » mesure 400 % de la scène et se décale de 45 % de sa largeur (1,8 scène).
// Un panneau de position p (0 = début, 1 = fin du défilement) est au centre de l'écran quand la progression vaut p.
const TRACK_SCREENS = 4;
const TRAVEL_SCREENS = 0.45 * TRACK_SCREENS;
const trackLeft = (p: number) => `${(((0.5 + TRAVEL_SCREENS * p) / TRACK_SCREENS) * 100).toFixed(2)}%`;

type Panel = {
  slug: string;
  alt: string;
  objectPosition: string;
  /** Index du message imprimé sur ce panneau (sinon : légende de marque fixe) */
  message?: 0 | 1 | 2;
  /** Position de passage (progression) sur mobile ; absent = panneau réservé à l'ordinateur */
  mobileAt?: number;
  desktopAt: number;
};

const PANELS: readonly Panel[] = [
  {
    slug: "distribution-flyers-automobilistes-01",
    alt: "Un agent en roller, casque sur la tête, tend un flyer à un automobiliste au volant d'une voiture jaune, dans la circulation.",
    objectPosition: "50% 25%",
    message: 0,
    mobileAt: 0.2,
    desktopAt: 0.1,
  },
  {
    slug: "visuel-distribution-flyers-01",
    alt: "Affiche de l'entreprise : un agent en roller distribue un flyer, avec la liste des prestations (distribution de flyers, location de camions parade, hôtesses événementielles, collecte de données) et le numéro de téléphone.",
    objectPosition: "50% 0%",
    desktopAt: 0.3,
  },
  {
    slug: "agent-flyer-portrait-01",
    alt: "Un agent au bonnet noir et au t-shirt blanc tient un flyer à la main, debout sur un carrefour animé.",
    objectPosition: "50% 35%",
    message: 1,
    mobileAt: 0.5,
    desktopAt: 0.5,
  },
  {
    slug: "distribution-flyers-automobilistes-02",
    alt: "Un agent glisse un flyer par la vitre ouverte d'un pick-up blanc, au milieu des véhicules à l'arrêt.",
    objectPosition: "50% 30%",
    desktopAt: 0.7,
  },
  {
    slug: "equipe-agents-rollers-01",
    alt: "Quatre agents en roller et t-shirt orange, chacun un flyer à la main, devant un grand panneau d'affichage au bord de la route.",
    objectPosition: "50% 40%",
    message: 2,
    mobileAt: 0.8,
    desktopAt: 0.9,
  },
];

// Lampadaires : entre les panneaux (positions de passage, mobile et ordinateur)
const LAMPS_MOBILE = [0.05, 0.35, 0.65, 0.95];
const LAMPS_DESKTOP = [0.2, 0.4, 0.6, 0.8, 1];

const SPEED_LINE_WIDTHS = [100, 70, 90, 55, 85, 60, 95, 65, 80, 50];

function PanelPhoto({ slug, alt, objectPosition }: Pick<Panel, "slug" | "alt" | "objectPosition">) {
  const base = `/images/services/${slug}`;
  const sizes = "(min-width: 768px) 16vw, 40vw";
  return (
    <picture>
      <source type="image/avif" srcSet={`${base}-640.avif 640w, ${base}-1080.avif 960w`} sizes={sizes} />
      <source type="image/webp" srcSet={`${base}-640.webp 640w, ${base}-1080.webp 960w`} sizes={sizes} />
      {/* variantes -640/-1080 déjà optimisées : servies telles quelles, sans repasser par next/image */}
      <img
        src={`${base}-640.webp`}
        alt={alt}
        width={640}
        height={640}
        loading="lazy"
        decoding="async"
        sizes={sizes}
        style={{ objectPosition }}
        className="size-full object-cover"
      />
    </picture>
  );
}

function AdPanel({ panel }: { panel: Panel }) {
  const mobile = panel.mobileAt !== undefined;
  const style = {
    "--lm": mobile ? trackLeft(panel.mobileAt ?? 0) : undefined,
    "--ld": trackLeft(panel.desktopAt),
  } as React.CSSProperties;
  return (
    <figure
      data-anim="panel"
      style={style}
      className={`absolute bottom-[calc(26%+2.5svh)] w-[min(40vw,24svh)] md:bottom-[calc(26%+5svh)] -translate-x-1/2 left-[var(--lm)] md:left-[var(--ld)] md:w-[min(16vw,27svh)] calm:static calm:w-full calm:translate-x-0 ${
        mobile ? "" : "hidden md:block calm:hidden"
      }`}
    >
      {/* Cadre néon et photo « rétroéclairée » : voile sombre léger et lueur intérieure */}
      <div className="rounded-md border-2 border-neon bg-asphalt p-1 shadow-neon">
        <div className="relative aspect-square overflow-hidden rounded-sm">
          <PanelPhoto slug={panel.slug} alt={panel.alt} objectPosition={panel.objectPosition} />
          <div aria-hidden="true" className="absolute inset-0 bg-asphalt/25 shadow-[inset_0_0_24px_var(--glow-neon-soft)]" />
        </div>
        <figcaption
          aria-hidden="true"
          className="mt-1 flex min-h-11 items-center justify-center px-1 text-center font-display text-lg leading-none tracking-wide md:min-h-14 md:text-2xl calm:hidden"
        >
          {panel.message !== undefined ? (
            <span data-anim="caption" data-msg={panel.message} className="text-neon">
              {MESSAGES[panel.message]}
            </span>
          ) : (
            <span className="text-neon-mid">Sport Roller Pub</span>
          )}
        </figcaption>
      </div>
      {/* Pied du panneau, posé sur le trottoir */}
      <div aria-hidden="true" className="mx-auto h-[2.5svh] w-1 bg-neon-dim md:h-[5svh] calm:hidden" />
    </figure>
  );
}

export default function SceneGlisse() {
  return (
    <GlisseAnimator>
      <div
        data-anim="stage"
        className="sticky top-0 h-svh overflow-clip calm:static calm:flex calm:h-auto calm:flex-col calm:pb-28 calm:pt-12"
      >
        {/* 1. Vidéo de fond (parallaxe −5 %), assombrie par un dégradé de couleur asphalte en opacité fixe */}
        {/* Bouton pause : en bas à droite sur mobile (le titre occupe le haut), en haut à droite sur ordinateur */}
        <HeroVideo
          variants={VIDEO_VARIANTS}
          layerClassName="absolute inset-y-0 left-0 w-[110%] calm:w-full"
          buttonClassName="bottom-2 right-2 md:bottom-auto md:right-6 md:top-[5rem]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 bg-gradient-to-b from-asphalt/75 via-asphalt/55 to-asphalt"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-[26%] z-10 h-[40%] bg-[linear-gradient(to_top,var(--glow-neon-soft),transparent)] calm:hidden"
        />

        {/* 2. Skyline du Plateau (parallaxe −15 %), ordinateur seulement */}
        <div
          aria-hidden="true"
          data-anim="skyline"
          className="absolute bottom-[26%] left-0 z-10 hidden h-[38%] w-[150%] md:block calm:hidden"
        >
          <Skyline />
        </div>

        {/* Titre, paragraphe et messages : vrai HTML. La liste n'est lue que par les lecteurs d'écran tant que
            les messages sont imprimés sur les panneaux ; elle devient visible en composition fixe. */}
        <div className="absolute inset-x-0 top-0 z-50 px-4 pt-20 sm:px-6 md:pt-24 calm:static calm:pt-0">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-lg md:max-w-4xl">
              <h2 id="titre-glisse" data-reveal="title" className="text-[2.125rem] leading-none text-text sm:text-5xl md:text-6xl">
                Votre message traverse <span className="text-neon">la ville</span>
              </h2>
              <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-text md:max-w-xl md:text-base">
                Nos agents en roller vont à la rencontre de vos clients, dans toutes les communes d&apos;Abidjan et
                partout en Côte d&apos;Ivoire.
              </p>
              <ul className="sr-only calm:not-sr-only calm:mt-5 calm:grid calm:gap-3">
                {MESSAGES.map((message) => (
                  <li
                    key={message}
                    className="calm:border-l-2 calm:border-neon calm:pl-3 calm:font-display calm:text-2xl calm:leading-none calm:text-neon"
                  >
                    {message}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* 3. Mobilier : lampadaires et panneaux (parallaxe −45 %). Calque de 400 % de la scène. */}
        <div
          data-anim="furniture"
          className="absolute inset-y-0 left-0 z-20 w-[400%] calm:relative calm:inset-y-auto calm:mx-auto calm:mt-8 calm:grid calm:w-full calm:max-w-2xl calm:grid-cols-3 calm:gap-3 calm:px-4"
        >
          {LAMPS_MOBILE.map((p) => (
            <StreetLamp key={`m${p}`} className="left-[var(--l)] md:hidden" style={{ "--l": trackLeft(p) } as React.CSSProperties} />
          ))}
          {LAMPS_DESKTOP.map((p) => (
            <StreetLamp key={`d${p}`} className="left-[var(--l)] hidden md:block" style={{ "--l": trackLeft(p) } as React.CSSProperties} />
          ))}
          {PANELS.map((panel) => (
            <AdPanel key={panel.slug} panel={panel} />
          ))}
        </div>

        {/* 4. Chaussée (parallaxe la plus rapide) : bord de trottoir néon et marquage au sol répété */}
        <div
          aria-hidden="true"
          data-anim="road"
          className="absolute bottom-0 left-0 z-30 h-[26%] w-[400%] border-t-2 border-neon-dim bg-asphalt shadow-[0_-10px_28px_var(--glow-neon-soft)] calm:w-full"
        >
          <div className="absolute inset-x-0 top-[48%] h-[3px] bg-[repeating-linear-gradient(90deg,var(--color-muted)_0_3.5rem,transparent_3.5rem_8rem)] opacity-70" />
          <div className="absolute inset-x-0 bottom-[10%] h-px bg-asphalt-edge" />
        </div>

        {/* 5. Rolleur (avance de gauche à droite) avec ses lignes de vitesse */}
        <div
          data-anim="skater"
          className="absolute bottom-[3%] left-[3%] z-40 w-[45vw] md:bottom-[2%] md:w-[min(20vw,17rem)] calm:relative calm:bottom-auto calm:left-auto calm:mx-auto calm:mt-8"
        >
          <div
            aria-hidden="true"
            data-anim="speed-lines"
            className="absolute right-[88%] top-[30%] flex h-[50%] w-[130%] flex-col justify-between calm:hidden"
          >
            {SPEED_LINE_WIDTHS.map((width, i) => (
              <span
                key={i}
                style={{ width: `${width}%` }}
                className={`ml-auto block h-0.5 rounded-full bg-gradient-to-l from-neon-mid to-transparent ${
                  i >= 4 ? "max-md:hidden" : ""
                }`}
              />
            ))}
          </div>
          <div data-anim="lean" className="relative">
            <div
              aria-hidden="true"
              className="absolute -inset-x-[10%] -bottom-[8%] h-[70%] bg-[radial-gradient(closest-side,var(--glow-neon-soft),transparent)]"
            />
            <RollerSkater className="relative" />
          </div>
        </div>
      </div>
    </GlisseAnimator>
  );
}
