// Textes d'activité de la séquence « moment » (une phrase à la fois au centre de la spirale + liste lisible par
// Google et les lecteurs d'écran). Formulations cohérentes avec docs/contenue/infos-entreprise.md ; aucun chiffre non
// confirmé (pas de « 1 000 000+ flyers » ni de « 6 ans d'expérience »).

export const MOMENT_TEXTES = [
  "Distribution de flyers et de prospectus à Abidjan et partout en Côte d'Ivoire",
  "Besoin d'une caravane publicitaire ? Parades avec camions dans la zone de votre choix",
  "Publicité terrain et street marketing dans toutes les communes d'Abidjan",
  "Intervention à Cocody : Campus, Saint-Jean, Riviera, Angré et Deux-Plateaux",
  "Votre zone, votre campagne : nous intervenons où vos clients se trouvent",
  "Campagnes de sensibilisation et activation de marque sur le terrain",
  "Cours de roller à domicile et en groupe : Cocody, Bingerville, Port-Bouët, Marcory, Koumassi, Yopougon",
  "Vente de roller et d'équipements complets pour enfants et adultes",
] as const;

/** Sujet court de chaque message (objet de l'e-mail et début du message WhatsApp), dans le même ordre que MOMENT_TEXTES. */
const SUJETS = [
  "Distribution de flyers et de prospectus",
  "Caravane publicitaire",
  "Publicité terrain et street marketing",
  "Intervention à Cocody",
  "Campagne dans ma zone",
  "Campagne de sensibilisation et activation de marque",
  "Cours de roller",
  "Achat de roller et d'équipements",
] as const;

/** Messages du fil de la séquence « moment » : phrase affichée + sujet pour les actions de contact. */
export const MOMENT_MESSAGES = MOMENT_TEXTES.map((texte, i) => ({ texte, sujet: SUJETS[i] ?? texte }));
