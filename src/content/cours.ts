// Formules de cours de roller — source : docs/contenue/infos-entreprise.md §4.
import { communes } from "./communes";

// Montants en FCFA, entiers. Un champ absent = information non fournie (ne rien inventer).
export type Cours = {
  slug: string;
  nom: string;
  description: string;
  /** Tarif en FCFA ; absent = « sur demande » */
  prixFCFA?: number;
  /** Précision affichée après le prix */
  unite?: string;
};

export const cours: readonly Cours[] = [
  {
    slug: "domicile",
    nom: "Cours à domicile",
    description:
      "Un coach vient chez vous ou dans un lieu convenu, selon vos disponibilités et votre niveau. Séance de 1 à 2 h maximum.",
    prixFCFA: 10000,
    unite: "par séance",
  },
  {
    slug: "individuel",
    nom: "Coaching individuel",
    description: "Coaching individuel sur le mois, selon votre horaire.",
    prixFCFA: 50000,
    unite: "forfait mensuel",
  },
  {
    slug: "collectif",
    nom: "Cours en groupe",
    description:
      "Des cours collectifs le samedi et le dimanche (2 séances par semaine) dans la zone de regroupement la plus proche de vous.",
    prixFCFA: 25000,
    unite: "pour 8 séances",
  },
  {
    slug: "perfectionnement",
    nom: "Formation et perfectionnement",
    description: "Pour progresser une fois les bases acquises. Tarif et modalités sur demande.",
  },
];

export const fraisInscriptionFCFA = 9000;
export const ageMinimumCours = 3;
export const niveaux = ["Débutant", "Intermédiaire", "Confirmé"];

/** Lieux des cours collectifs, dérivés de communes.ts (source : infos-entreprise.md §4). */
export const lieuxCoursCollectifs = communes
  .filter((c) => c.hasCourses)
  .map((c) => ({ slug: c.slug, nom: c.slug === "cocody" ? "Cocody (Université / Campus)" : c.name }));
