// Détails des prestations pub — source : docs/contenue/infos-entreprise.md §3. Rien n'est inventé :
// un champ absent = information non fournie. Toutes les prestations sont sur devis (QUOTE_ONLY).
import type { QuantityUnit } from "@/lib/validation";

/** Champs du brief affichés dans le configurateur, déduits de « le prix dépend de… » (tarifSelon). */
export type ServiceBrief = {
  /** Unité de quantité par défaut ; absent = pas de champ quantité */
  quantityUnit?: QuantityUnit;
  duration?: boolean;
  agents?: boolean;
  /** Libellé du champ « nombre d'agents » si la prestation parle d'hôtesses */
  agentsLabel?: string;
};

export type ServiceDetail = {
  description: string;
  pour?: string;
  inclus?: string;
  /** Ce dont dépend le prix */
  tarifSelon: string;
  /** Champs utiles pour le devis (jamais plus que ce que « tarifSelon » justifie) */
  brief: ServiceBrief;
  delai?: string;
  /** Titre de page (balise title) */
  seoTitle: string;
  seoDescription: string;
};

export const servicesDetail: Record<string, ServiceDetail> = {
  "distribution-flyers": {
    description:
      "Nous organisons la distribution de supports publicitaires auprès du public ciblé : zones commerciales, quartiers, lieux de passage, espaces fréquentés et emplacements définis avec le client. Les opérations sont adaptées à la zone, au public visé, au volume de supports et à la durée de la campagne.",
    pour: "Entreprises, commerces, restaurants, écoles, marques, agences, organisateurs d'événements, associations et institutions.",
    inclus:
      "Organisation de la campagne, mobilisation des agents, définition des zones et exécution de la distribution selon le brief validé. Modalités de compte rendu à convenir avec le client.",
    tarifSelon: "le volume de flyers, les zones, le nombre d'agents et la durée",
    brief: { quantityUnit: "flyers", duration: true, agents: true },
    delai: "Selon l'ampleur de la campagne et la disponibilité des équipes.",
    seoTitle: "Distribution de flyers à Abidjan et en Côte d'Ivoire",
    seoDescription:
      "Distribution de flyers et de prospectus à Abidjan et partout en Côte d'Ivoire : agents de terrain, zones ciblées, devis sur mesure. Demandez votre devis sur WhatsApp.",
  },
  "street-marketing": {
    description:
      "SPORT ROLLER PUB MARKETING conçoit et déploie des opérations de street marketing et de publicité terrain : présence d'équipes dans les zones ciblées, diffusion de messages, distribution de supports et contact direct avec le public. Les actions sont adaptées aux objectifs de visibilité, de lancement ou de promotion du client.",
    pour: "Marques, entreprises, commerces, agences de communication, organisateurs d'événements et institutions.",
    tarifSelon: "le dispositif, la zone, la durée et les effectifs",
    brief: { duration: true, agents: true },
    seoTitle: "Street marketing et publicité terrain à Abidjan",
    seoDescription:
      "Street marketing et publicité terrain à Abidjan et en Côte d'Ivoire : équipes dans les zones ciblées, messages et supports au contact du public. Devis sur mesure.",
  },
  "activation-marque": {
    description:
      "Mise en place d'actions de proximité destinées à attirer l'attention, présenter un produit ou un service, favoriser les échanges avec les consommateurs et renforcer la visibilité de la marque sur les lieux ciblés.",
    tarifSelon: "le concept, les moyens humains, le matériel, le lieu et la durée",
    brief: { duration: true, agents: true },
    seoTitle: "Activation de marque et animation commerciale à Abidjan",
    seoDescription:
      "Activation de marque et animation commerciale à Abidjan et en Côte d'Ivoire : opérations promotionnelles et animations au contact du public pour faire découvrir votre marque. Devis sur mesure.",
  },
  sensibilisation: {
    description:
      "Déploiement d'équipes sur les zones ciblées pour relayer des messages de sensibilisation, distribuer des supports d'information et échanger avec les publics concernés. Le contenu et le déroulement sont définis avec le donneur d'ordre.",
    tarifSelon: "la zone, la durée, les supports et le nombre d'agents",
    brief: { quantityUnit: "unites", duration: true, agents: true },
    seoTitle: "Campagnes de sensibilisation sur le terrain en Côte d'Ivoire",
    seoDescription:
      "Campagnes de sensibilisation de terrain à Abidjan et en Côte d'Ivoire : équipes d'agents, supports d'information et échanges avec les populations. Devis sur mesure.",
  },
  "parade-camions": {
    description:
      "Organisation de campagnes itinérantes avec camions publicitaires pour accroître la visibilité d'une marque, d'un produit ou d'un événement dans les quartiers et communes ciblés. Le parcours, la durée et le dispositif sont définis avec le client.",
    tarifSelon: "le parcours, la durée et les moyens mobilisés",
    brief: { duration: true },
    seoTitle: "Parade publicitaire avec camions à Abidjan",
    seoDescription:
      "Parades publicitaires avec camions à Abidjan et en Côte d'Ivoire : faites circuler votre message dans les quartiers ciblés. Parcours et dispositif sur mesure, devis gratuit.",
  },
  hotesses: {
    description:
      "Mobilisation d'hôtesses événementielles pour l'accueil, l'orientation des invités, l'information du public et l'appui aux opérations promotionnelles, selon les consignes de l'organisateur.",
    tarifSelon: "le nombre d'hôtesses, la mission, le lieu et la durée",
    brief: { duration: true, agents: true, agentsLabel: "Nombre d'hôtesses" },
    seoTitle: "Hôtesses événementielles à Abidjan",
    seoDescription:
      "Hôtesses événementielles à Abidjan : accueil, orientation et information du public lors de vos événements et opérations promotionnelles. Devis sur mesure.",
  },
  "collecte-donnees": {
    description:
      "Mobilisation de commerciaux ou d'agents de terrain pour recueillir des informations auprès des publics ciblés, réaliser des enquêtes ou effectuer des opérations de prospection, à partir des questions et consignes validées par le client.",
    tarifSelon: "le questionnaire, le volume de données, la zone et la durée",
    brief: { quantityUnit: "contacts", duration: true },
    seoTitle: "Collecte de données commerciales sur le terrain à Abidjan",
    seoDescription:
      "Collecte de données commerciales à Abidjan et en Côte d'Ivoire : enquêtes et prospection par des agents de terrain, selon vos consignes. Devis sur mesure.",
  },
};
