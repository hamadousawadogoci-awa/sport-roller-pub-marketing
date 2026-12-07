// Données de la scène « Toute la ville, quartier par quartier » (accueil) : vidéos jouées à l'arrêt du défilement.

/** Clips du client (déjà optimisés, légers, non « heavy »), répartis tour à tour sur les 13 communes. */
export const TOURNEE_CLIPS = [
  "video-3816",
  "video-4401",
  "video-4277",
  "video-4090",
].map((id) => ({ src: `/media/optimise/${id}-720.mp4`, poster: `/media/optimise/${id}-poster.webp` }));
