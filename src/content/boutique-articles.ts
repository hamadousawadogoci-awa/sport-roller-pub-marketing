// Articles de départ de la boutique (liste et prix fournis par le client). Source du script `npm run db:seed:boutique`.
// Une fois en base, tout se modifie dans l'admin. Prix de départ en FCFA entiers.
export const CATEGORY_ORDER: string[] = ["Rollers", "Protections", "Packs", "Skate et trottinettes", "Accessoires"];

export type IconKey =
  | "rollerKid" | "rollerAdult" | "protectionKid" | "protectionAdult" | "helmet"
  | "skateboard" | "scooter" | "packKid" | "packAdult" | "default";

export type StarterArticle = {
  slug: string;
  name: string;
  category: string;
  price: number;
  /** Icône affichée tant que l'article n'a pas de photo */
  icon: IconKey;
  /** false = masqué (nom exact à confirmer par le client) */
  published: boolean;
  description: string;
};

export const starterArticles: StarterArticle[] = [
  { slug: "rollers-enfant", name: "Rollers simples enfant", category: "Rollers", price: 20000, icon: "rollerKid", published: true,
    description: "Rollers pour enfant, pour débuter ou progresser à Abidjan. Le modèle et la pointure sont confirmés avec vous. Retrait à Cocody ou livraison." },
  { slug: "rollers-adulte", name: "Rollers simples adulte", category: "Rollers", price: 45000, icon: "rollerAdult", published: true,
    description: "Rollers pour adulte, pour les loisirs ou l'entraînement à Abidjan. Le modèle et la pointure sont confirmés avec vous. Retrait à Cocody ou livraison." },
  { slug: "sac-a-confirmer", name: "Sac (nom à confirmer)", category: "Accessoires", price: 20000, icon: "default", published: false,
    description: "Disponible à Abidjan : le modèle est confirmé avec vous. Retrait à Cocody ou livraison." },
  { slug: "protection-complete-adulte", name: "Protection complète adulte", category: "Protections", price: 18000, icon: "protectionAdult", published: true,
    description: "Genouillères, coudières et protège-poignets pour adulte, pour rouler mieux protégé à Abidjan. Retrait à Cocody ou livraison." },
  { slug: "protection-complete-enfant", name: "Protection complète enfant", category: "Protections", price: 15000, icon: "protectionKid", published: true,
    description: "Genouillères, coudières et protège-poignets pour enfant, utiles dès les premiers cours de roller. À Abidjan : retrait à Cocody ou livraison." },
  { slug: "casque-a-confirmer", name: "Casque (nom à confirmer)", category: "Protections", price: 10000, icon: "helmet", published: false,
    description: "Disponible à Abidjan : le modèle est confirmé avec vous. Retrait à Cocody ou livraison." },
  { slug: "skateboard", name: "Skateboard", category: "Skate et trottinettes", price: 20000, icon: "skateboard", published: true,
    description: "Skateboard pour la glisse à Abidjan. Le modèle est confirmé avec vous. Retrait à Cocody ou livraison." },
  { slug: "trottinette", name: "Trottinette", category: "Skate et trottinettes", price: 25000, icon: "scooter", published: true,
    description: "Trottinette pour se déplacer et s'amuser à Abidjan. Le modèle est confirmé avec vous. Retrait à Cocody ou livraison." },
  { slug: "pack-roller-casque-enfant", name: "Pack roller + casque complet enfant", category: "Packs", price: 45000, icon: "packKid", published: true,
    description: "Pack enfant réunissant des rollers et un casque complet, pour s'équiper en une fois à Abidjan. Retrait à Cocody ou livraison." },
  { slug: "pack-roller-casque-adulte", name: "Pack roller + casque complet adulte", category: "Packs", price: 75000, icon: "packAdult", published: true,
    description: "Pack adulte réunissant des rollers et un casque complet, pour s'équiper en une fois à Abidjan. Retrait à Cocody ou livraison." },
];
