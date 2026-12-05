// Coordonnées officielles — source : docs/contenue/infos-entreprise.md §1 (confirmées le 25/11/2026).
// Source unique : ne jamais recopier ces valeurs ailleurs dans le code.
import { communes } from "./communes";

export const entreprise = {
  nom: "SPORT ROLLER PUB MARKETING",
  phone: { e164: "+2250700247414", display: "+225 07 00 24 74 14", short: "07 00 24 74 14" },
  whatsapp: { e164: "+2250767819925", display: "+225 07 67 81 99 25", short: "07 67 81 99 25" },
  email: "contact@sportrollerpub.com",
  address: {
    locality: "Cocody",
    city: "Abidjan",
    country: "CI",
    /** Repères affichés tels que fournis par l'entreprise */
    repere: "Centre de formation au Campus de Cocody — équipe également présente à Cocody Saint-Jean",
  },
  disponibilite: "Disponibles toute l'année, pour les campagnes comme pour les cours.",
  reponse: "Réponse immédiate, dans la mesure du possible. WhatsApp en priorité.",
} as const;

/** Réseaux sociaux : renseigner `href` quand le lien exact est fourni (icône affichée seulement alors). */
export const reseaux: readonly { id: string; label: string; href?: string }[] = [
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "tiktok", label: "TikTok" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "youtube", label: "YouTube" },
];

/** Lien WhatsApp avec message pré-rempli (optionnel). */
export function whatsappHref(message?: string): string {
  const base = `https://wa.me/${entreprise.whatsapp.e164.replace("+", "")}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const phoneHref = `tel:${entreprise.phone.e164}`;
export const emailHref = `mailto:${entreprise.email}`;
/** Lien e-mail avec objet pré-rempli. */
export const emailSubjectHref = (subject: string) => `${emailHref}?subject=${encodeURIComponent(subject)}`;

/** Données structurées LocalBusiness (SEO local). */
export function localBusinessJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${siteUrl}/#entreprise`,
    name: entreprise.nom,
    url: siteUrl,
    telephone: entreprise.phone.e164,
    email: entreprise.email,
    description:
      "Distribution de flyers, street marketing, publicité terrain et activation de marque à Abidjan et en Côte d'Ivoire. Cours de roller à domicile et en groupe.",
    address: {
      "@type": "PostalAddress",
      addressLocality: `${entreprise.address.locality}, ${entreprise.address.city}`,
      addressCountry: entreprise.address.country,
    },
    contactPoint: [
      { "@type": "ContactPoint", contactType: "customer service", telephone: entreprise.phone.e164, availableLanguage: "fr" },
      { "@type": "ContactPoint", contactType: "WhatsApp", telephone: entreprise.whatsapp.e164, availableLanguage: "fr" },
    ],
    areaServed: [
      ...communes.map((c) => ({ "@type": "City", name: c.name })),
      { "@type": "Country", name: "Côte d'Ivoire" },
    ],
    sameAs: reseaux.flatMap((r) => (r.href ? [r.href] : [])),
  };
}
