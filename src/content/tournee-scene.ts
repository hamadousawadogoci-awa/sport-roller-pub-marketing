// Données de la scène « Toute la ville, quartier par quartier » (accueil) : vidéos jouées à l'arrêt du défilement
// et affiches de la route 3D. Aucune donnée inventée : communes et prestations viennent de leurs sources uniques.
import { stations } from "./carte-abidjan";
import { communePhoto, communePhotoAlt } from "./communes-images";
import { services } from "./services";

/** Clips du client (déjà optimisés, légers, non « heavy »), répartis tour à tour sur les 13 communes. */
export const TOURNEE_CLIPS = [
  "video-3816",
  "video-4401",
  "video-4277",
  "video-4090",
].map((id) => ({ src: `/media/optimise/${id}-720.mp4`, poster: `/media/optimise/${id}-poster.webp` }));

export type Poster = { id: string; kind: "commune" | "prestation"; label: string; src: string; alt: string };

const communePosters: Poster[] = stations.flatMap(({ commune }) => {
  const src = communePhoto(commune.slug);
  return src
    ? [{ id: `commune-${commune.slug}`, kind: "commune" as const, label: commune.name, src, alt: communePhotoAlt(commune.name) }]
    : [];
});

const servicePosters: Poster[] = services.flatMap((service) =>
  service.photo
    ? [
        {
          id: `prestation-${service.slug}`,
          kind: "prestation" as const,
          label: service.nom,
          src: `/images/services/${service.photo.slug}-640.webp`,
          alt: service.photo.alt,
        },
      ]
    : [],
);

/** Une prestation toutes les deux communes, de chaque côté de la route à tour de rôle. */
export const POSTERS: readonly Poster[] = communePosters.flatMap((poster, index) => {
  const service = servicePosters[Math.floor(index / 2)];
  return index % 2 === 1 && service ? [poster, service] : [poster];
});
