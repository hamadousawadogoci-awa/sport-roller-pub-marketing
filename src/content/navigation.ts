// Liens de navigation du site public (en-tête, menu mobile, pied de page)
export type NavLink = { href: string; label: string };

export const mainNav: NavLink[] = [
  { href: "/pub", label: "Pub terrain" },
  { href: "/roller", label: "Roller" },
  { href: "/boutique", label: "Boutique" },
  { href: "/contact", label: "Contact" },
];

export const accountLinks = {
  quote: { href: "/pub/devis", label: "Demander un devis" },
  cart: { href: "/panier", label: "Panier" },
  login: { href: "/compte", label: "Mon compte" },
} satisfies Record<string, NavLink>;

export const footerNav: { title: string; links: NavLink[] }[] = [
  {
    title: "Sport Roller Pub",
    links: [
      { href: "/pub", label: "Nos prestations" },
      { href: "/pub/zones", label: "Zones couvertes" },
      { href: "/pub/devis", label: "Demander un devis" },
    ],
  },
  {
    title: "Roller Training & Shop",
    links: [
      { href: "/roller/cours", label: "Cours de roller" },
      { href: "/roller/reservation", label: "Réserver un cours" },
      { href: "/boutique", label: "Boutique" },
    ],
  },
  {
    title: "L'entreprise",
    links: [
      { href: "/a-propos", label: "À propos" },
      { href: "/contact", label: "Contact" },
      { href: "/mentions-legales", label: "Mentions légales" },
      { href: "/cgv", label: "CGV" },
    ],
  },
];
