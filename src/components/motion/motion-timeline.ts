// ============================================================================
// CHRONOLOGIE DE LA PRÉSENTATION MOTION (/motion)
// Un seul endroit à modifier pour caler la présentation sur la vidéo :
// changez `start` et `end` (en secondes, mesurées sur la vidéo) de chaque scène.
// Les scènes « liste » (prestations, roller, zones) répartissent leur durée
// à parts égales entre leurs éléments : allonger une scène allonge chaque élément.
// ============================================================================

/** Durée de la vidéo de présentation, en secondes (97,1 s = 1:37). */
export const MOTION_DURATION = 97.1;

/** Dimensions fixes de la scène (16:9), mise à l'échelle pour tenir dans la fenêtre. */
export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

/** Colonne centrale réservée à la vidéo (portrait 9:16) : rien d'autre ne doit s'y afficher. */
export const VIDEO_COLUMN = { x: 656, width: 608 } as const;

export type MotionScene = {
  id: string;
  /** Nom lisible, pour s'y retrouver */
  label: string;
  /** Début de la scène (secondes) */
  start: number;
  /** Fin de la scène (secondes) */
  end: number;
};

export const motionScenes = [
  { id: "opening", label: "Ouverture : logo et roue", start: 0, end: 5 },
  { id: "intro", label: "Présentation : titre de l'accueil", start: 5, end: 12 },
  { id: "services", label: "Les 7 prestations (≈ 6 s chacune)", start: 12, end: 54 },
  { id: "roller", label: "Roller : cours, coaching, boutique (4 × 4,5 s)", start: 54, end: 72 },
  { id: "zones", label: "Zones : les 13 communes", start: 72, end: 86 },
  { id: "end", label: "Fin : coordonnées et devis (reste affichée)", start: 86, end: MOTION_DURATION },
] as const satisfies readonly MotionScene[];

export type MotionSceneId = (typeof motionScenes)[number]["id"];

export function getScene(id: MotionSceneId): MotionScene {
  const scene = motionScenes.find((s) => s.id === id);
  if (!scene) throw new Error(`Scène inconnue : ${id}`);
  return scene;
}

/** Créneau de l'élément `index` (sur `count`) dans une scène « liste » : parts égales. */
export function getSlot(id: MotionSceneId, index: number, count: number): { start: number; end: number } {
  const { start, end } = getScene(id);
  const step = (end - start) / count;
  return { start: start + index * step, end: start + (index + 1) * step };
}

/** Ordre des prestations (slugs de src/content/services.ts). */
export const MOTION_SERVICE_ORDER = [
  "distribution-flyers",
  "street-marketing",
  "activation-marque",
  "sensibilisation",
  "parade-camions",
  "hotesses",
  "collecte-donnees",
] as const;

/** Ordre des cartes roller : slugs de src/content/cours.ts, puis la boutique. */
export const MOTION_ROLLER_ORDER = ["domicile", "collectif", "individuel", "boutique"] as const;

/** Communes qui apparaissent en premier (slugs) ; les autres suivent dans l'ordre de src/content/communes.ts. */
export const MOTION_ZONES_FIRST = ["bingerville", "anyama", "songon", "abobo", "adjame", "attecoube"] as const;

/** Page vers laquelle mène le bouton « Demander un devis » de la fin. */
export const MOTION_QUOTE_HREF = "/pub/devis";

/** Vidéo maîtresse (horloge de toute la présentation) et son image d'attente. */
export const MOTION_VIDEO = {
  src: "/media/optimise/presentation-720.mp4",
  poster: "/media/optimise/presentation-poster.webp",
} as const;
