// Scène 4 (54-72 s) : univers ROLLER TRAINING & SHOP, 4 cartes (cours à domicile, cours en groupe, coaching, boutique).
// Titres et textes : src/content/cours.ts. Photos : /images/cours/enfant-roller-0N (mêmes fichiers que l'accueil).
// Boutique : texte repris de la page /boutique (aucun texte inventé), pictogramme à la place d'une photo.
import ShopPictogram from "@/components/sections/accueil/ShopPictogram";
import Photo from "@/components/ui/Photo";
import { cours } from "@/content/cours";
import { MOTION_ROLLER_ORDER } from "../motion-timeline";
import SlideScene, { buildSlideScene, type SlideItem } from "./SlideScene";
import type { BuildArgs } from "../motion-anim";

const PHOTO_ALT = "Enfant équipé de rollers, casque et protections, pendant un cours de roller à Abidjan";
const PHOTO_BY_SLUG: Record<string, number> = { domicile: 1, collectif: 2, individuel: 3 };

// Repris de la page /boutique (src/app/(site)/boutique/page.tsx)
const SHOP = {
  title: "Boutique",
  text: "Rollers, protections, casques, roues et pièces. Retrait à Cocody ou livraison.",
} as const;

function coursItem(slug: string): SlideItem[] {
  const c = cours.find((entry) => entry.slug === slug);
  if (!c) return [];
  const n = PHOTO_BY_SLUG[slug] ?? 1;
  return [
    {
      id: c.slug,
      title: c.nom,
      text: c.description,
      media: (
        <Photo
          base={`/images/cours/enfant-roller-0${n}`}
          alt={PHOTO_ALT}
          width={1080}
          height={1273}
          priority
          className="size-full object-cover"
        />
      ),
    },
  ];
}

const items: SlideItem[] = MOTION_ROLLER_ORDER.flatMap((slug) =>
  slug === "boutique"
    ? [
        {
          id: "boutique",
          title: SHOP.title,
          text: SHOP.text,
          media: (
            <div className="flex size-full items-center justify-center bg-track [&>svg]:size-[340px]!">
              <ShopPictogram category="rollers" />
            </div>
          ),
        },
      ]
    : coursItem(slug),
);

export default function RollerScene() {
  return <SlideScene sceneId="roller" label="Roller training et boutique" tag="Roller Training & Shop" items={items} />;
}

export function buildRoller(args: BuildArgs) {
  buildSlideScene(args, "roller", items.length);
}
