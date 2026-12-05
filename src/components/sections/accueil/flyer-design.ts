// Dessin des flyers sur canvas 2D, partagé par l'ouverture et le hero : [x, y, largeur, hauteur] sur 36 × 48.
export const FLYER_MARKS = [
  [5, 6, 26, 10],
  [5, 23, 26, 3],
  [5, 31, 26, 3],
  [5, 39, 16, 3],
] as const;

export const FLYER_PAPERS = ["--color-flyer-yellow", "--color-neon", "--color-text"] as const;
