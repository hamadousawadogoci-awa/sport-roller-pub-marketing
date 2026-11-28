// Photos des communes (public/images/villes/<slug>.jpg…). La liste est établie au build par next.config.ts
// et figée dans COMMUNE_IMAGES : la page peut se régénérer en ligne sans lire le disque.
const files = JSON.parse(process.env.COMMUNE_IMAGES ?? "{}") as Record<string, string>;

export function communeImage(slug: string): string | undefined {
  const file = files[slug];
  return file ? `/images/villes/${file}` : undefined;
}
