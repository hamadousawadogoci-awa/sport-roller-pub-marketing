// Source unique des communes desservies (CLAUDE.md §8 bis).
// Ordre imposé, repris partout : bandeau de l'accueil, pied de page, carte, pages /zones/[slug].
// Les quartiers (Riviera, Palmeraie, Riviera Golf, Angré, Deux-Plateaux, Saint-Jean) sont rattachés à Cocody, ce ne sont pas des communes.
export type Commune = {
  slug: string;
  name: string;
  quartiers?: string[];
  /** Des cours collectifs ont lieu dans cette commune (Cocody : Campus). */
  hasCourses: boolean;
};

export const communes: readonly Commune[] = [
  { slug: "abobo", name: "Abobo", hasCourses: false },
  { slug: "adjame", name: "Adjamé", hasCourses: false },
  { slug: "attecoube", name: "Attécoubé", hasCourses: false },
  { slug: "cocody", name: "Cocody", quartiers: ["Riviera", "Palmeraie", "Riviera Golf", "Angré", "Deux-Plateaux", "Saint-Jean"], hasCourses: true },
  { slug: "koumassi", name: "Koumassi", hasCourses: true },
  { slug: "marcory", name: "Marcory", hasCourses: true },
  { slug: "plateau", name: "Plateau", hasCourses: false },
  { slug: "port-bouet", name: "Port-Bouët", hasCourses: true },
  { slug: "treichville", name: "Treichville", hasCourses: false },
  { slug: "yopougon", name: "Yopougon", hasCourses: true },
  { slug: "bingerville", name: "Bingerville", hasCourses: true },
  { slug: "anyama", name: "Anyama", hasCourses: false },
  { slug: "songon", name: "Songon", hasCourses: false },
];

export function getCommune(slug: string): Commune | undefined {
  return communes.find((c) => c.slug === slug);
}

export function communeHref(commune: Commune): string {
  return `/zones/${commune.slug}`;
}
