// Prestations publicitaires — tarifs à compléter (étape 3 puis 5).
// Source unique de la grille de l'accueil (scène 3) et de /pub. Les phrases courtes reprennent
// docs/contenue/infos-entreprise.md §3 ; `photo` n'est renseigné que si le fichier existe dans public/images/services/.
export type ServicePhoto = {
  /** Nom du fichier sans suffixe : `${slug}-640.avif|webp` */
  slug: string;
  alt: string;
};

export type Service = {
  slug: string;
  nom: string;
  tarif: string;
  /** Phrase courte affichée sur la carte */
  court: string;
  /** Absent = pictogramme à la place de la photo (aucune photo fournie pour cette prestation) */
  photo?: ServicePhoto;
};

export const services: readonly Service[] = [
  {
    slug: "distribution-flyers",
    nom: "Distribution de flyers et prospectus",
    tarif: "sur devis",
    court: "Distribution professionnelle de flyers et prospectus dans les communes d'Abidjan et partout en Côte d'Ivoire.",
    photo: {
      slug: "distribution-flyers-automobilistes-03",
      alt: "Un agent en rollers distribue un flyer à un automobiliste dans la circulation à Abidjan.",
    },
  },
  {
    slug: "street-marketing",
    nom: "Street marketing et publicité terrain",
    tarif: "sur devis",
    court: "Des actions de communication de proximité pour rendre votre marque visible directement sur le terrain.",
    photo: {
      slug: "visuel-distribution-flyers-01",
      alt: "Visuel publicitaire « Distribution de flyers partout à Abidjan » : un agent en rollers au contact des automobilistes.",
    },
  },
  {
    slug: "activation-marque",
    nom: "Activation de marque et animation commerciale",
    tarif: "sur devis",
    court: "Faites découvrir votre marque grâce à des opérations promotionnelles et des animations au contact du public.",
    photo: {
      slug: "equipe-agents-rollers-02",
      alt: "Une équipe d'agents en rollers pose avec les supports d'une campagne publicitaire à Abidjan.",
    },
  },
  {
    slug: "sensibilisation",
    nom: "Campagnes de sensibilisation",
    tarif: "sur devis",
    court: "Des campagnes de terrain pour informer, sensibiliser et mobiliser les populations.",
    photo: {
      slug: "campagne-sensibilisation-flyer-01",
      alt: "Gros plan sur un flyer de campagne de sensibilisation tenu par un agent.",
    },
  },
  {
    slug: "parade-camions",
    nom: "Parades publicitaires avec camions",
    tarif: "sur devis",
    court: "Faites circuler votre message grâce à des parades mobiles dans les zones ciblées.",
  },
  {
    slug: "hotesses",
    nom: "Hôtesses événementielles",
    tarif: "sur devis",
    court: "Des hôtesses pour accueillir, orienter et accompagner le public lors de vos événements.",
  },
  {
    slug: "collecte-donnees",
    nom: "Collecte de données commerciales",
    tarif: "sur devis",
    court: "Collecte d'informations sur le terrain pour mieux connaître vos prospects et votre marché.",
    photo: {
      slug: "distribution-porte-a-porte-01",
      alt: "Un agent en rollers dépose un flyer devant la porte d'un commerce à Abidjan.",
    },
  },
];
