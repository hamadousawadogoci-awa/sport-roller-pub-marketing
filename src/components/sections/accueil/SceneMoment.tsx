// Séquence « moment » : spirale de 100 éléments (91 photos + 9 vidéos du client, non retouchés), juste après
// l'ouverture. Balisage rendu côté serveur : titre, légende de chapitre, éléments (images chargées à l'approche,
// sauf les premiers et les 6 de la version calme) et boutons des deux univers. Le mouvement est ajouté par
// MomentAnimator / moment-timeline. Sans animation (mouvement réduit, sans JavaScript, écran bas) : pas
// d'épinglage, 6 photos fixes, légende et boutons visibles.
import MomentAnimator from "./MomentAnimator";
import "./moment.css";
import RollerSkater from "./RollerSkater";
import Button from "@/components/ui/Button";
import SceneFallback from "@/components/three/SceneFallback";
import { MOMENT_CHAPTERS, MOMENT_ITEMS, type MomentItem } from "@/content/moment";
import { MOMENT_TEXTES } from "@/content/moment-textes";

const EAGER = 9; // éléments dont l'image est dans le HTML (fenêtre visible au départ sur ordinateur)

function Item({ item, index }: { item: MomentItem; index: number }) {
  const calm = item.kind === "photo" && item.calm;
  const eager = index < EAGER || calm;

  return (
    <li
      data-item=""
      data-kind={item.kind}
      data-chapter={item.chapter}
      className={`absolute left-1/2 top-1/2 aspect-[3/4] h-[19svh] overflow-hidden rounded-2xl border border-asphalt-edge bg-surface opacity-0 will-change-transform md:h-[28svh] calm:static calm:h-56 calm:opacity-100 short:static short:h-56 short:opacity-100 ${
        calm ? "" : "calm:hidden short:hidden"
      }`}
    >
      {item.kind === "photo" ? (
        <picture>
          <source type="image/avif" {...(eager ? { srcSet: `${item.base}-640.avif` } : { "data-srcset": `${item.base}-640.avif` })} />
          <source type="image/webp" {...(eager ? { srcSet: `${item.base}-640.webp` } : { "data-srcset": `${item.base}-640.webp` })} />
          <img
            {...(eager ? { src: `${item.base}-640.webp` } : { "data-src": `${item.base}-640.webp` })}
            alt={item.alt}
            width={640}
            height={853}
            loading={index < 2 ? "eager" : "lazy"}
            decoding="async"
            className={`size-full ${item.r < 1.1 ? "object-contain" : "object-cover"}`}
          />
        </picture>
      ) : (
        // Vidéo du client : poster tout de suite, source posée à l'approche et lecture seulement pour les plus proches
        <video
          muted
          loop
          playsInline
          preload="none"
          poster={item.poster}
          data-src={item.src}
          data-heavy={item.heavy ? "" : undefined}
          aria-label={item.label}
          className="size-full object-cover"
        />
      )}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-neon/30" />
    </li>
  );
}


export default function SceneMoment() {
  return (
    <MomentAnimator>
      <div data-anim="track" className="h-[840svh] md:h-[800svh] short:h-auto calm:h-auto">
        <div className="relative h-svh overflow-clip sticky top-0 short:static short:flex short:h-auto short:flex-col short:gap-8 short:py-10 calm:static calm:flex calm:h-auto calm:flex-col calm:gap-8 calm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(45%_40%_at_50%_50%,var(--glow-neon-soft),transparent)] opacity-60"
          />

          {/* Décor fixe (rolleur et roue néon, 30 % d'opacité) : dans la zone épinglée, il ne suit pas la spirale */}
          <div aria-hidden="true" className="moment-bg pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[48svh] opacity-30 calm:hidden short:hidden">
            <div className="absolute bottom-[5svh] right-[4%] size-[52vw] md:right-[12%] md:size-[24rem]">
              <SceneFallback variant="roue" />
            </div>
            <div className="absolute inset-x-0 bottom-[3svh] mx-auto w-[64vw] max-w-[28rem] md:w-[26rem]">
              <RollerSkater />
            </div>
          </div>

          {/* Textes d'activité : liste lisible par Google et les lecteurs d'écran ; visible telle quelle en version fixe */}
          <ul className="sr-only calm:not-sr-only calm:space-y-2 calm:px-4 calm:text-center calm:text-muted short:not-sr-only short:space-y-2 short:px-4 short:text-center short:text-muted">
            {MOMENT_TEXTES.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>

          {/* Texte du centre : une phrase à la fois, elle apparaît puis repart au fil du défilement (moment-timeline) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[305] flex items-center justify-center px-6 calm:hidden short:hidden">
            <p
              data-center=""
              className="max-w-[min(86vw,36rem)] rounded-2xl bg-bg/60 px-5 py-4 text-center font-display text-2xl uppercase leading-tight text-white opacity-0 [text-shadow:0_2px_16px_#000] md:text-4xl"
            >
              {MOMENT_TEXTES[0]}
            </p>
          </div>

          {/* Vidéo à l'arrêt du défilement : au centre, muette, les vidéos du client s'enchaînent (moment-timeline) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[306] flex items-center justify-center calm:hidden short:hidden">
            <div data-stop="" className="aspect-[9/16] h-[52svh] overflow-hidden rounded-2xl border border-neon/50 bg-black opacity-0 shadow-[0_0_40px_var(--glow-neon-soft)]">
              <video muted playsInline preload="none" className="size-full object-contain" />
            </div>
          </div>

          {/* Titre et chapitre en cours : colonne à gauche, hors de la spirale */}
          <div className="absolute left-4 top-[9svh] z-[300] max-w-[14rem] text-left [text-shadow:0_2px_14px_#000] md:left-10 md:top-[16svh] md:max-w-[19rem] calm:static calm:max-w-none calm:px-4 calm:text-center short:static short:max-w-none short:px-4 short:text-center">
            <h2 id="titre-moment" className="text-xl leading-none text-text sm:text-2xl md:text-4xl calm:text-3xl">
              Des moments sur le terrain <span className="text-neon">et sur la piste</span>
            </h2>
            <p data-caption="" aria-live="off" className="mt-2 text-xs font-semibold uppercase tracking-wider text-neon md:mt-3 md:text-sm calm:hidden short:hidden">
              {MOMENT_CHAPTERS[0]}
            </p>
          </div>

          <ul data-spiral="" className="absolute inset-0 calm:static calm:flex calm:flex-wrap calm:justify-center calm:gap-3 calm:px-4 short:static short:flex short:flex-wrap short:justify-center short:gap-3 short:px-4">
            {MOMENT_ITEMS.map((item, index) => (
              <Item key={item.id} item={item} index={index} />
            ))}
          </ul>

          {/* Fin de séquence : choix des deux univers */}
          <div
            data-cta=""
            className="absolute inset-0 z-[310] flex flex-col items-center justify-center gap-4 px-4 text-center calm:static calm:py-4 short:static short:py-4"
          >
            <h3 className="text-3xl leading-none text-text sm:text-5xl md:text-6xl">Choisissez votre univers</h3>
            <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button href="/pub" size="lg">
                SPORT ROLLER PUB
              </Button>
              <Button href="/roller" size="lg" variant="outline">
                ROLLER TRAINING &amp; SHOP
              </Button>
            </div>
          </div>
        </div>
      </div>
    </MomentAnimator>
  );
}
