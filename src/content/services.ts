// Prestations publicitaires — tarifs à compléter (étape 3 puis 5).
// Source unique de la grille de l'accueil (scène 3) et de /pub. Les phrases courtes reprennent
// docs/contenue/infos-entreprise.md §3 ; `photo` : fichiers `${slug}-640|1080.avif|webp` dans public/images/services/ (personnes en roller).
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
  /** Images complémentaires affichées en entier (sans recadrage) sur la fiche de la prestation */
  galerie?: readonly (ServicePhoto & { width: number; height: number; legende: string })[];
};

export const services: readonly Service[] = [
  {
    slug: "distribution-flyers",
    nom: "Distribution de flyers et prospectus",
    tarif: "sur devis",
    court: "Distribution professionnelle de flyers et prospectus dans les communes d'Abidjan et partout en Côte d'Ivoire.",
    photo: {
      slug: "distribution-flyers-automobilistes-10",
      alt: "Un patineur casqué, en rollers, tend un flyer par la vitre d'une voiture bleu foncé dans la circulation à Abidjan.",
    },
  },
  {
    slug: "street-marketing",
    nom: "Street marketing et publicité terrain",
    tarif: "sur devis",
    court: "Des actions de communication de proximité pour rendre votre marque visible directement sur le terrain.",
    photo: {
      slug: "distribution-flyers-automobilistes-12",
      alt: "Un agent en rollers, casquette blanche, distribue des flyers aux automobilistes dans un embouteillage à Abidjan.",
    },
  },
  {
    slug: "activation-marque",
    nom: "Activation de marque et animation commerciale",
    tarif: "sur devis",
    court: "Faites découvrir votre marque grâce à des opérations promotionnelles et des animations au contact du public.",
    photo: {
      slug: "equipe-agents-rollers-01",
      alt: "Quatre agents en rollers, casqués et en tee-shirts orange, tiennent des flyers devant une grande affiche publicitaire.",
    },
  },
  {
    slug: "sensibilisation",
    nom: "Campagnes de sensibilisation",
    tarif: "sur devis",
    court: "Des campagnes de terrain pour informer, sensibiliser et mobiliser les populations.",
    photo: {
      slug: "equipe-agents-rollers-03",
      alt: "Un groupe d'agents en rollers, casqués et en tee-shirts blancs, tient des flyers sur une avenue d'Abidjan.",
    },
  },
  {
    slug: "parade-camions",
    nom: "Parades publicitaires avec camions",
    tarif: "sur devis",
    court: "Faites circuler votre message grâce à des parades mobiles dans les zones ciblées.",
    photo: {
      slug: "parade-camion-01",
      alt: "Un camion publicitaire à plateau ouvert, bâché rouge et orange, transporte une équipe debout dans la circulation.",
    },
    galerie: [
      {
        slug: "parade-camion-02",
        width: 1080,
        height: 1034,
        alt: "Camion de parade vu de l'arrière, couvert de bâches publicitaires, avec les dimensions de chaque emplacement indiquées par des flèches (de 0,5 à 7 mètres).",
        legende: "Emplacements publicitaires du camion et leurs dimensions.",
      },
    ],
  },
  {
    slug: "hotesses",
    nom: "Hôtesses événementielles",
    tarif: "sur devis",
    court: "Des hôtesses pour accueillir, orienter et accompagner le public lors de vos événements.",
    photo: {
      slug: "hotesse-evenementielle-01",
      alt: "Un groupe d'hôtesses en tee-shirts orange et pantalons noirs pose devant un camion publicitaire aux couleurs vives.",
    },
  },
  {
    slug: "collecte-donnees",
    nom: "Collecte de données commerciales",
    tarif: "sur devis",
    court: "Collecte d'informations sur le terrain pour mieux connaître vos prospects et votre marché.",
    photo: {
      slug: "distribution-flyers-automobilistes-03",
      alt: "Un agent en rollers, bonnet noir, tend un papier à un conducteur par la fenêtre d'une voiture rouge arrêtée dans le trafic.",
    },
  },
];
