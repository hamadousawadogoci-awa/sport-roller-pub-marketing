// Lecture du catalogue de la boutique (étape 7). Côté serveur uniquement, SANS « use server ».
// Seuls les produits actifs ayant au moins une variante active (prix > 0) sont visibles.
// Le stock exact n'est jamais exposé : `available` est plafonné à 10 (0 = rupture).
import { db } from "@/lib/db";
import { displayAvailable } from "@/lib/shop/totals";
import type { ShopProduct } from "@/lib/shop/types";
import type { Prisma } from "@/generated/prisma/client";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CATEGORY_MAX = 80;

const activeVariants = { isActive: true, price: { gt: 0 } } satisfies Prisma.ProductVariantWhereInput;

const productSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  category: true,
  images: true,
  variants: {
    where: activeVariants,
    orderBy: [{ price: "asc" }, { sku: "asc" }],
    select: { id: true, sku: true, size: true, color: true, price: true, stock: true },
  },
} satisfies Prisma.ProductSelect;

type ProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

function toShopProduct(row: ProductRow): ShopProduct {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    images: [...row.images],
    priceFrom: Math.min(...row.variants.map((v) => v.price)),
    variants: row.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      price: v.price,
      available: displayAvailable(v.stock),
    })),
  };
}

const visibleProduct = { isActive: true, variants: { some: activeVariants } } satisfies Prisma.ProductWhereInput;

/** Produits visibles, par nom ; filtre facultatif par catégorie (valeur exacte). */
export async function listProducts(opts: { category?: string } = {}): Promise<ShopProduct[]> {
  const category = opts.category?.trim();
  if (category !== undefined && (category === "" || category.length > CATEGORY_MAX)) return [];
  const rows = await db.product.findMany({
    where: { ...visibleProduct, ...(category ? { category } : {}) },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: productSelect,
  });
  return rows.map(toShopProduct);
}

/** Fiche produit ; null si le slug est mal formé, inconnu, inactif ou sans variante active (→ 404). */
export async function getProductBySlug(slug: string): Promise<ShopProduct | null> {
  if (typeof slug !== "string" || slug.length > 120 || !SLUG_PATTERN.test(slug)) return null;
  const row = await db.product.findFirst({ where: { ...visibleProduct, slug }, select: productSelect });
  return row ? toShopProduct(row) : null;
}

/** Catégories ayant au moins un produit visible, par ordre alphabétique. */
export async function listCategories(): Promise<string[]> {
  const rows = await db.product.findMany({
    where: visibleProduct,
    distinct: ["category"],
    select: { category: true },
    orderBy: { category: "asc" },
  });
  return rows.map((r) => r.category);
}
