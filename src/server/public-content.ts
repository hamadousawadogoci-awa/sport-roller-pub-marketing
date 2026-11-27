// Contenu public géré par l'administration : prestations, formules de cours, actualités. Côté serveur uniquement, SANS « use server ».
// Seuls les éléments actifs / publiés sortent d'ici. Base injoignable ou table vide → contenu statique de src/content.
// Une table remplie dont tout est désactivé donne une liste vide : la désactivation de l'administration est respectée.
import { cache } from "react";
import { cours, type Cours } from "@/content/cours";
import { services, type Service } from "@/content/services";
import type { PricingMode } from "@/generated/prisma/client";

const DB_TIMEOUT_MS = 4000;
const ARTICLES_MAX = 30;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Lecture protégée : null si la base ne répond pas (le site doit toujours s'afficher). */
async function safeRead<T>(label: string, read: (db: typeof import("@/lib/db").db) => Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // Import différé : sans DATABASE_URL, src/lib/db lève une erreur dès son chargement.
    const query = import("@/lib/db").then(({ db }) => read(db));
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("délai dépassé")), DB_TIMEOUT_MS);
    });
    return await Promise.race([query, timeout]);
  } catch (e) {
    console.error(`[contenu public] ${label} illisible :`, e instanceof Error ? e.message : e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ─── Prestations ─────────────────────────────────────────────────────────────

export type PublicServiceOption = { id: string; label: string; unit: string | null; unitPrice: number | null };
export type PublicService = Pick<Service, "slug" | "nom" | "court" | "photo"> & {
  pricingMode: PricingMode;
  /** Prix de base en FCFA ; null = sur devis */
  basePrice: number | null;
  options: PublicServiceOption[];
};

const staticServices = (): PublicService[] =>
  services.map(({ slug, nom, court, photo }) => ({ slug, nom, court, photo, pricingMode: "QUOTE_ONLY", basePrice: null, options: [] }));

export const getPublicServices = cache(async (): Promise<PublicService[]> => {
  const rows = await safeRead("prestations", (db) =>
    db.service.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        slug: true,
        name: true,
        shortDescription: true,
        pricingMode: true,
        basePrice: true,
        isActive: true,
        options: {
          orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
          select: { id: true, label: true, unit: true, unitPrice: true },
        },
      },
    }),
  );
  if (!rows?.length) return staticServices();
  return rows
    .filter((r) => r.isActive)
    .map((r) => {
      const quoteOnly = r.pricingMode === "QUOTE_ONLY";
      return {
        slug: r.slug,
        nom: r.name,
        court: r.shortDescription,
        photo: services.find((s) => s.slug === r.slug)?.photo,
        pricingMode: r.pricingMode,
        basePrice: quoteOnly ? null : r.basePrice,
        // « Sur devis » : aucun prix ne sort, options comprises.
        options: quoteOnly ? [] : r.options,
      };
    });
});

// ─── Formules de cours ───────────────────────────────────────────────────────

export const getPublicCourses = cache(async (): Promise<Cours[]> => {
  const rows = await safeRead("formules de cours", (db) =>
    db.courseType.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true, description: true, price: true, priceUnit: true, isActive: true },
    }),
  );
  if (!rows?.length) return [...cours];
  return rows
    .filter((r) => r.isActive)
    .map((r) => ({
      slug: r.slug,
      nom: r.name,
      description: r.description,
      prixFCFA: r.price ?? undefined,
      unite: r.priceUnit ?? undefined,
    }));
});

// ─── Actualités ──────────────────────────────────────────────────────────────

const cardSelect = { slug: true, title: true, excerpt: true, coverImage: true, publishedAt: true } as const;

/** Articles publiés, du plus récent au plus ancien. Base injoignable → liste vide (aucun article inventé). */
export async function getPublishedArticles() {
  const rows = await safeRead("actualités", (db) =>
    db.article.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: ARTICLES_MAX,
      select: cardSelect,
    }),
  );
  return rows ?? [];
}

export type PublicArticle = Awaited<ReturnType<typeof getPublishedArticles>>[number];

/** null = inconnu ou brouillon (404) ; "unavailable" = base injoignable. */
export const getPublishedArticle = cache(async (slug: string) => {
  if (slug.length > 80 || !SLUG_RE.test(slug)) return null;
  const result = await safeRead("article", async (db) => ({
    article: await db.article.findFirst({ where: { slug, status: "PUBLISHED" }, select: { ...cardSelect, content: true } }),
  }));
  return result ? result.article : "unavailable";
});

// ─── Plan du site ────────────────────────────────────────────────────────────

/** Adresses des produits visibles et des articles publiés. Base injoignable → listes vides. */
export async function getSitemapContent() {
  const [products, articles] = await Promise.all([
    safeRead("plan du site (produits)", (db) =>
      db.product.findMany({
        where: { isActive: true, variants: { some: { isActive: true, price: { gt: 0 } } } },
        select: { slug: true, updatedAt: true },
      }),
    ),
    safeRead("plan du site (actualités)", (db) =>
      db.article.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } }),
    ),
  ]);
  return { products: products ?? [], articles: articles ?? [] };
}
