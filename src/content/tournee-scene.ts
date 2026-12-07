// Données de la scène « Toute la ville, quartier par quartier » (accueil) : panneaux de la route et vidéos jouées
// à l'arrêt du défilement. Communes : ordre et noms viennent de carte-abidjan / communes (sources uniques).
import { stations } from "./carte-abidjan";
import { communePhoto, communePhotoAlt } from "./communes-images";

/** Clips du client (déjà optimisés, légers, non « heavy »), répartis tour à tour sur les 13 communes. */
export const TOURNEE_CLIPS = [
  "video-3816",
  "video-4401",
  "video-4277",
  "video-4090",
].map((id) => ({ src: `/media/optimise/${id}-720.mp4`, poster: `/media/optimise/${id}-poster.webp` }));

/** Panneaux de la route : une affiche par commune, dans l'ordre de la tournée (de Songon à Port-Bouët). */
export const TOURNEE_PANNEAUX = stations.map(({ commune }, index) => ({
  slug: commune.slug,
  name: commune.name,
  photo: communePhoto(commune.slug),
  alt: communePhotoAlt(commune.name),
  clip: TOURNEE_CLIPS[index % TOURNEE_CLIPS.length]?.src,
}));
