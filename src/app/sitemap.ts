// Plan du site : pages publiques, communes (source unique), puis prestations, produits et articles actifs.
// Base injoignable : prestations statiques, sans produit ni article (voir src/server/public-content.ts).
import type { MetadataRoute } from "next";
import { communeHref, communes } from "@/content/communes";
import { siteUrl } from "@/lib/site-url";
import { getPublicServices, getSitemapContent } from "@/server/public-content";

export const revalidate = 3600;

const pages = [
  "/",
  "/pub",
  "/pub/services",
  "/pub/devis",
  "/pub/zones",
  "/roller",
  "/roller/cours",
  "/roller/reservation",
  "/roller/actualites",
  "/boutique",
  "/a-propos",
  "/contact",
  "/mentions-legales",
  "/cgv",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [services, { products, articles }] = await Promise.all([getPublicServices(), getSitemapContent()]);
  const entry = (path: string, lastModified?: Date) => ({ url: `${siteUrl}${path}`, lastModified });

  return [
    ...pages.map((path) => entry(path)),
    ...communes.map((c) => entry(communeHref(c))),
    ...services.map((s) => entry(`/pub/services/${s.slug}`)),
    ...products.map((p) => entry(`/boutique/${p.slug}`, p.updatedAt)),
    ...articles.map((a) => entry(`/roller/actualites/${a.slug}`, a.updatedAt)),
  ];
}
