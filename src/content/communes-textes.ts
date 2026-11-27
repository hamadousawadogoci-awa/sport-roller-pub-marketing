// Textes propres à chaque commune (jamais de copier-coller : angle, services et formulations différents).
// Règle : aucune information inventée. Seuls faits utilisés : la structure du site (services, lieux de cours
// de infos-entreprise.md §4, quartiers de Cocody) et des repères généraux sur la commune, à faire valider.
export type CommuneTexte = {
  slug: string;
  /** Balise <title> (sans le suffixe du site) */
  metaTitle: string;
  metaDescription: string;
  h1: string;
  accroche: string;
  intro: string;
  /** Slugs des prestations mises en avant, dans l'ordre */
  services: readonly string[];
  servicesTexte: string;
  coursTexte: string;
};

export const communesTextes: readonly CommuneTexte[] = [
  {
    slug: "plateau",
    metaTitle: "Flyers, street marketing et hôtesses au Plateau, Abidjan",
    metaDescription:
      "Publicité terrain au Plateau (Abidjan) : distribution de flyers à la sortie des bureaux, activation de marque et hôtesses événementielles. Cours de roller à domicile. Devis rapide.",
    h1: "Publicité terrain au Plateau, le quartier des affaires d'Abidjan",
    accroche: "Touchez les actifs là où ils travaillent.",
    intro:
      "Le Plateau est le quartier des affaires et des administrations d'Abidjan : tours de bureaux, banques, sièges d'entreprises. Aux heures de pointe, la circulation de salariés y est très forte. Pour une marque, c'est l'endroit où rencontrer des actifs pressés, à la pause de midi comme à la sortie du travail.",
    services: ["distribution-flyers", "activation-marque", "hotesses"],
    servicesTexte:
      "Au Plateau, nous privilégions des opérations courtes et très ciblées : distribution de flyers aux abords des immeubles de bureaux, activation de marque devant un lieu d'affaires, hôtesses événementielles pour un séminaire, un salon ou un lancement de produit. Les emplacements et les horaires sont arrêtés avec vous, selon le brief validé.",
    coursTexte:
      "Il n'y a pas de cours collectif au Plateau. Le coaching à domicile ou individuel reste possible, selon la disponibilité du coach, et les cours en groupe ont lieu à Cocody (Campus), Marcory, Koumassi, Port-Bouët, Yopougon et Bingerville.",
  },
  {
    slug: "cocody",
    metaTitle: "Flyers, street marketing et cours de roller à Cocody, Abidjan",
    metaDescription:
      "Cocody (Riviera, Angré, Deux-Plateaux, Saint-Jean) : notre commune d'attache. Distribution de flyers, street marketing, cours de roller au Campus et à domicile. Devis rapide.",
    h1: "Flyers, street marketing et cours de roller à Cocody",
    accroche: "Notre siège est ici, nos équipes aussi.",
    intro:
      "Notre siège et notre centre de formation sont à Cocody, au niveau du Campus, et l'équipe est également présente à Saint-Jean. La commune regroupe des zones d'affaires et de forte affluence : Riviera, Palmeraie, Riviera Golf (Cocody Golf), Angré, Deux-Plateaux et Saint-Jean. Commerces, restaurants, résidences et forte circulation en font des zones idéales pour la distribution de flyers et le street marketing.",
    services: ["distribution-flyers", "street-marketing", "activation-marque", "collecte-donnees"],
    servicesTexte:
      "Parce que nous sommes basés ici, nos équipes interviennent à Cocody avec une grande réactivité. Distribution de flyers dans les rues commerçantes et devant les résidences, street marketing sur les axes très fréquentés, animations commerciales pour un commerce ou un restaurant, collecte de données auprès des habitants : toutes nos prestations pub sont disponibles dans les quartiers de la commune.",
    coursTexte:
      "Notre centre de formation est au Campus de Cocody : les cours collectifs ont lieu au Campus de Cocody (Université), le samedi et le dimanche, avec 2 séances par semaine. Vous préférez rouler chez vous ? Le coach vient à domicile dans les quartiers de la commune, selon ses disponibilités.",
  },
  {
    slug: "marcory",
    metaTitle: "Flyers, publicité terrain et cours de roller à Marcory, Abidjan",
    metaDescription:
      "Marcory (Abidjan) : distribution de flyers pour commerces et restaurants, street marketing de proximité et cours de roller en groupe, individuels ou à domicile. Devis rapide.",
    h1: "Flyers et cours de roller à Marcory",
    accroche: "Une commune de commerces et de familles.",
    intro:
      "Marcory est une commune où les commerces, les restaurants et les lieux de sortie côtoient de nombreux quartiers d'habitation, de la Zone 4 à Biétry, sans oublier le centre commercial Cap Sud. Les habitudes de consommation y sont très locales : on achète, on mange et on sort près de chez soi. C'est un terrain idéal pour une communication de proximité.",
    services: ["distribution-flyers", "street-marketing", "activation-marque"],
    servicesTexte:
      "Si vous avez une boutique, un restaurant, un institut ou une enseigne qui s'adresse aux habitants du quartier, la distribution de flyers à pied ou en rollers est la prestation la plus directe, en Zone 4, à Biétry ou autour de Cap Sud. Nous la complétons par du street marketing et des animations devant votre point de vente pour attirer le passage.",
    coursTexte:
      "Marcory fait partie des lieux de cours en groupe : séances collectives le samedi et le dimanche, avec 25 000 FCFA pour 8 séances et 9 000 FCFA de frais d'inscription. Le coaching individuel et les cours à domicile sont aussi proposés dans la commune.",
  },
  {
    slug: "treichville",
    metaTitle: "Parades, flyers et street marketing à Treichville, Abidjan",
    metaDescription:
      "Treichville (Abidjan) : parades publicitaires avec camions, distribution de flyers et street marketing dans une commune très animée. Cours de roller à domicile. Devis rapide.",
    h1: "Parades et street marketing à Treichville",
    accroche: "Une commune qui ne dort jamais vraiment.",
    intro:
      "Treichville est l'une des communes les plus animées d'Abidjan : le marché de Treichville, la proximité du port, des commerces et de grands axes très fréquentés. La rue y est un espace de passage permanent, ce qui en fait un lieu de choix pour les messages qui doivent se voir de loin.",
    services: ["parade-camions", "street-marketing", "distribution-flyers"],
    servicesTexte:
      "Sur de grands axes aussi passants, une parade publicitaire avec camions donne de la visibilité à un lancement, une promotion ou un événement. Le parcours et la durée sont définis avec vous. Nous l'accompagnons de street marketing et de distribution de flyers sur les points de passage choisis.",
    coursTexte:
      "Il n'y a pas de cours collectif à Treichville. Vous pouvez néanmoins prendre des cours de roller à domicile ou en individuel dans la commune, selon la disponibilité du coach. Les cours en groupe les plus proches se tiennent à Marcory, Koumassi ou Port-Bouët.",
  },
  {
    slug: "adjame",
    metaTitle: "Flyers, parades et collecte de données à Adjamé, Abidjan",
    metaDescription:
      "Adjamé (Abidjan) : distribution de flyers dans une commune à très forte fréquentation, parades publicitaires avec camions et collecte de données auprès des commerçants. Devis rapide.",
    h1: "Flyers, parades et enquêtes de terrain à Adjamé",
    accroche: "Là où le monde passe, votre message aussi.",
    intro:
      "Adjamé est connue pour son grand marché et pour la densité de sa fréquentation. Sa gare routière en fait un carrefour de passage de toute la ville : commerçants, clients et voyageurs s'y croisent toute la journée. Peu de communes offrent autant de contacts en si peu de temps, à condition d'organiser la présence des agents avec méthode.",
    services: ["distribution-flyers", "parade-camions", "collecte-donnees"],
    servicesTexte:
      "Nous y organisons des distributions de flyers et de prospectus à fort volume, avec des équipes réparties autour du marché et de la gare routière. Les parades avec camions permettent de faire entendre un message dans la foule. Autre usage : la collecte de données commerciales, par exemple une enquête auprès des commerçants à partir de vos questions.",
    coursTexte:
      "Adjamé n'accueille pas de cours collectif. Les cours de roller à domicile et le coaching individuel restent possibles dans la commune, selon la disponibilité du coach, avec un horaire adapté au vôtre.",
  },
  {
    slug: "yopougon",
    metaTitle: "Flyers, sensibilisation et cours de roller à Yopougon, Abidjan",
    metaDescription:
      "Yopougon (Abidjan) : campagnes de flyers et de sensibilisation dans la plus grande commune de la ville, parades, cours de roller en groupe le week-end et à domicile. Devis rapide.",
    h1: "Campagnes de terrain et cours de roller à Yopougon",
    accroche: "Une grande commune, il faut des équipes à la hauteur.",
    intro:
      "Yopougon est l'une des communes les plus vastes et les plus peuplées d'Abidjan. On n'y couvre pas tout avec quelques agents : il faut découper la zone en secteurs, répartir les équipes et suivre la campagne de près. C'est précisément ce que nous organisons avec le client avant de démarrer, sans oublier les lieux de sortie très fréquentés comme la Rue Princesse.",
    services: ["distribution-flyers", "sensibilisation", "parade-camions", "activation-marque"],
    servicesTexte:
      "Distribution de flyers par secteurs, campagnes de sensibilisation pour informer et mobiliser les habitants, parades publicitaires avec camions, activations de marque, y compris autour de la Rue Princesse : le dispositif dépend de votre objectif, de la durée et du nombre d'agents. Plus la zone est étendue, plus un brief précis fait la différence.",
    coursTexte:
      "Yopougon fait partie des lieux de cours en groupe : séances collectives le samedi et le dimanche, dès 3 ans, pour enfants et adultes. Si vous préférez un coach chez vous, le cours à domicile est possible dans la commune, selon la disponibilité du coach.",
  },

  {
    slug: "abobo",
    metaTitle: "Flyers, sensibilisation et parades à Abobo, Abidjan",
    metaDescription:
      "Abobo (Abidjan) : distribution de flyers, campagnes de sensibilisation et parades publicitaires avec camions dans une commune très peuplée. Cours de roller à domicile. Devis rapide.",
    h1: "Flyers et campagnes de sensibilisation à Abobo",
    accroche: "Le nord d'Abidjan, au plus près des habitants.",
    intro:
      "Abobo est une commune populaire et très peuplée, située au nord d'Abidjan. Les rues y sont denses, la vie de quartier y est intense et les habitants se déplacent beaucoup à pied. Un message bien placé y rencontre vite beaucoup de monde.",
    services: ["distribution-flyers", "sensibilisation", "parade-camions"],
    servicesTexte:
      "Nous y menons des distributions de flyers par quartiers et des campagnes de sensibilisation, pour informer et mobiliser les habitants sur un sujet de santé, de sécurité ou de vie locale. Une parade avec camions peut compléter le dispositif pour toucher plusieurs quartiers en une journée. Les zones et les effectifs sont fixés avec vous.",
    coursTexte:
      "Pas de cours collectif à Abobo pour le moment. Le coaching individuel et les cours à domicile sont possibles dans la commune, selon la disponibilité du coach et à l'horaire qui vous convient.",
  },
  {
    slug: "attecoube",
    metaTitle: "Flyers, sensibilisation et street marketing à Attécoubé, Abidjan",
    metaDescription:
      "Attécoubé (Abidjan) : distribution de flyers de proximité, campagnes de sensibilisation et street marketing près du Plateau et de la lagune. Cours de roller à domicile. Devis rapide.",
    h1: "Communication de proximité à Attécoubé",
    accroche: "Entre le Plateau et la lagune, des habitants à rencontrer.",
    intro:
      "Attécoubé est une commune très habitée, voisine du Plateau et bordée par la lagune. Ses quartiers sont proches du centre d'affaires, ce qui donne à une campagne l'occasion de toucher des habitants qui travaillent au Plateau, sur leur trajet comme près de chez eux.",
    services: ["distribution-flyers", "sensibilisation", "street-marketing"],
    servicesTexte:
      "La proximité est notre meilleur atout ici : distribution de flyers dans les quartiers, campagnes de sensibilisation menées au contact des familles, opérations de street marketing sur les passages les plus fréquentés. Nous préparons avec vous les secteurs à couvrir, les horaires et le volume de supports.",
    coursTexte:
      "Il n'y a pas de cours collectif à Attécoubé. Les cours de roller à domicile et le coaching individuel restent possibles, selon la disponibilité du coach. Les cours en groupe ont lieu à Cocody (Campus), Marcory, Koumassi, Port-Bouët, Yopougon et Bingerville.",
  },
  {
    slug: "koumassi",
    metaTitle: "Flyers, publicité terrain et cours de roller à Koumassi, Abidjan",
    metaDescription:
      "Koumassi (Abidjan) : distribution de flyers, animation commerciale et cours de roller en groupe le week-end, individuels ou à domicile. Une commune commerçante du sud d'Abidjan. Devis rapide.",
    h1: "Publicité de proximité et cours de roller à Koumassi",
    accroche: "Des commerces à faire connaître, des élèves à faire rouler.",
    intro:
      "Koumassi est une commune très habitée du sud d'Abidjan, où l'activité commerciale rythme la vie quotidienne : marchés, boutiques et petits commerces de quartier. C'est un cadre où le bouche-à-oreille compte, et où une présence régulière sur le terrain fait vite connaître une enseigne.",
    services: ["distribution-flyers", "activation-marque", "street-marketing"],
    servicesTexte:
      "Pour un commerce ou une marque qui vise les habitants de Koumassi, nous proposons des distributions de flyers autour des lieux de passage, des animations commerciales pour présenter un produit et du street marketing en équipe. Chaque opération est dimensionnée selon votre zone, votre budget et la durée souhaitée.",
    coursTexte:
      "Koumassi est l'un de nos lieux de cours en groupe : séances collectives le samedi et le dimanche, 25 000 FCFA pour 8 séances, à partir de 3 ans. Le coaching individuel et le cours à domicile sont également proposés dans la commune.",
  },
  {
    slug: "port-bouet",
    metaTitle: "Flyers, hôtesses et cours de roller à Port-Bouët, Abidjan",
    metaDescription:
      "Port-Bouët (Abidjan) : street marketing, activation de marque, hôtesses événementielles et cours de roller en groupe dans la commune de l'aéroport et du bord de mer. Devis rapide.",
    h1: "Activation de marque et cours de roller à Port-Bouët",
    accroche: "Entre l'aéroport et le bord de mer, une commune de passage.",
    intro:
      "Port-Bouët est la commune de l'aéroport d'Abidjan et du bord de mer. Voyageurs, familles en sortie et habitants s'y croisent, avec une ambiance de loisirs le week-end. Pour une marque, c'est un lieu où l'on peut marquer les esprits dans un cadre détendu.",
    services: ["activation-marque", "hotesses", "street-marketing", "distribution-flyers"],
    servicesTexte:
      "Les opérations d'activation de marque et le street marketing trouvent ici un public disponible, surtout en fin de semaine. Nous pouvons aussi mettre à disposition des hôtesses événementielles pour un événement, un lancement ou une opération promotionnelle, et compléter par une distribution de flyers sur les lieux fréquentés.",
    coursTexte:
      "Port-Bouët fait partie des lieux de cours en groupe : cours collectifs le samedi et le dimanche, avec 2 séances par semaine. Le coaching individuel et les cours à domicile sont aussi possibles dans la commune, à l'horaire du client.",
  },
  {
    slug: "bingerville",
    metaTitle: "Flyers, animations et cours de roller à Bingerville, Abidjan",
    metaDescription:
      "Bingerville (Abidjan) : animation commerciale, distribution de flyers, campagnes de sensibilisation et cours de roller en groupe, individuels ou à domicile. Devis rapide.",
    h1: "Animations de terrain et cours de roller à Bingerville",
    accroche: "Une ville à part, à l'est d'Abidjan.",
    intro:
      "Bingerville est une ville historique, ancienne capitale de la Côte d'Ivoire, située à l'est d'Abidjan. Son rythme est plus posé que celui des grandes communes du centre, avec des habitants qui vivent et font leurs courses sur place. C'est un terrain pour des actions de proximité, bien préparées.",
    services: ["activation-marque", "distribution-flyers", "sensibilisation"],
    servicesTexte:
      "Une animation commerciale devant un commerce, une distribution de flyers dans les lieux de passage ou une campagne de sensibilisation s'y déroulent dans de bonnes conditions d'échange avec les habitants. Nous définissons avec vous les emplacements, les horaires et le nombre d'agents nécessaires.",
    coursTexte:
      "Bingerville est l'un de nos lieux de cours en groupe : séances collectives le samedi et le dimanche, dès 3 ans, pour enfants et adultes. Le coaching individuel et les cours à domicile sont également possibles, selon la disponibilité du coach.",
  },
  {
    slug: "anyama",
    metaTitle: "Flyers, sensibilisation et activation à Anyama, Abidjan",
    metaDescription:
      "Anyama (nord d'Abidjan) : distribution de flyers, campagnes de sensibilisation, parades avec camions et activation de marque aux portes d'Abidjan. Cours de roller à domicile. Devis rapide.",
    h1: "Campagnes de terrain à Anyama, aux portes d'Abidjan",
    accroche: "Le nord de l'agglomération, un public à aller chercher.",
    intro:
      "Anyama se situe au nord d'Abidjan, à la limite de l'agglomération. C'est une commune où de nombreux habitants font chaque jour la navette vers le reste de la ville, ce qui crée des moments de forte affluence aux heures de départ et de retour.",
    services: ["distribution-flyers", "sensibilisation", "parade-camions", "activation-marque"],
    servicesTexte:
      "Une campagne à Anyama s'organise souvent en plusieurs temps : distribution de flyers sur les lieux de passage, sensibilisation en porte-à-porte ou sur les places, parade avec camions pour couvrir une plus grande distance, puis activation de marque à un point fixe. Nous bâtissons le dispositif selon votre objectif et la durée disponible.",
    coursTexte:
      "Anyama n'accueille pas de cours collectif. Les cours de roller à domicile et le coaching individuel sont possibles, selon la disponibilité du coach et à l'horaire du client.",
  },
  {
    slug: "songon",
    metaTitle: "Flyers et sensibilisation à Songon, Abidjan : commerces et lotissements",
    metaDescription:
      "Songon (ouest d'Abidjan, bord de lagune) : campagnes de sensibilisation, flyers pour ouvertures de commerces et nouveaux lotissements. Cours de roller à domicile et en individuel. Devis rapide.",
    h1: "Sensibilisation et lancements de commerces à Songon",
    accroche: "Une commune en plein développement, à l'ouest d'Abidjan.",
    intro:
      "Songon est une commune en plein développement, à l'ouest d'Abidjan, au bord de la lagune. De nouveaux quartiers résidentiels y voient le jour, avec de nouveaux habitants qui découvrent leur environnement et cherchent les services proches de chez eux.",
    services: ["sensibilisation", "distribution-flyers", "activation-marque"],
    servicesTexte:
      "Les nouveaux quartiers appellent des campagnes de sensibilisation et des distributions de flyers adaptées : annoncer l'ouverture d'un commerce, faire connaître un nouveau lotissement, présenter une enseigne aux familles qui s'installent. Nous précisons avec vous les secteurs concernés et le calendrier.",
    coursTexte:
      "À Songon, les cours de roller se font à domicile ou en coaching individuel, selon la disponibilité du coach. Il n'y a pas de cours collectif dans la commune ; les cours en groupe ont lieu à Cocody (Campus), Marcory, Koumassi, Port-Bouët, Yopougon et Bingerville.",
  },
];

export function getCommuneTexte(slug: string): CommuneTexte | undefined {
  return communesTextes.find((t) => t.slug === slug);
}
