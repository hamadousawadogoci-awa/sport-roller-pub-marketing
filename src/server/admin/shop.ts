// Administration de la boutique : produits, variantes (taille, couleur, prix, stock). Sans « use server ».
// Stock : ajusté par DIFFÉRENCE dans une seule requête (jamais en dessous de 0), pour ne pas écraser un décrément de paiement simultané.
import { db } from "@/lib/db";
import { zodFields } from "@/lib/admin/form";
import { idSchema, productSchema, stockAdjustSchema, variantSchema } from "@/lib/admin/validation";
import { assertAdmin, type AdminActor } from "./guard";
import { done, fail, isUniqueViolation, type AdminResult } from "./result";

export const LOW_STOCK = 3;

export async function listProductsAdmin(admin: { role: string }) {
  assertAdmin(admin);
  return db.product.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: {
      id: true, name: true, slug: true, category: true, isActive: true, unlimitedStock: true,
      variants: { select: { id: true, price: true, stock: true, isActive: true } },
    },
  });
}

export async function getProductAdmin(admin: { role: string }, id: string) {
  assertAdmin(admin);
  if (!idSchema.safeParse(id).success) return null;
  return db.product.findUnique({ where: { id }, include: { variants: { orderBy: [{ createdAt: "asc" }] } } });
}

export async function saveProduct(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const { id, ...data } = parsed.data;
  try {
    if (id) {
      const res = await db.product.updateMany({ where: { id }, data });
      return res.count === 1 ? done("Produit enregistré.") : fail("Produit introuvable.");
    }
    const created = await db.product.create({ data, select: { id: true } });
    return done("Produit créé. Ajoutez maintenant au moins une variante (prix et stock).", `/admin/produits/${created.id}`);
  } catch (e) {
    if (isUniqueViolation(e)) return fail("Cette adresse (slug) est déjà utilisée.", { slug: "Adresse déjà utilisée par un autre produit." });
    throw e;
  }
}

export async function saveVariant(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = variantSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const { id, productId, stock, size, color, ...rest } = parsed.data;
  const data = { ...rest, size: size ?? null, color: color ?? null };
  try {
    if (id) {
      // Le stock ne se modifie pas ici (voir adjustStock) : prix, taille, couleur, statut seulement.
      const res = await db.productVariant.updateMany({ where: { id, productId }, data });
      return res.count === 1 ? done("Variante enregistrée.") : fail("Variante introuvable.");
    }
    if (!(await db.product.findUnique({ where: { id: productId }, select: { id: true } }))) return fail("Produit introuvable.");
    await db.productVariant.create({ data: { ...data, productId, stock } });
    return done("Variante ajoutée.");
  } catch (e) {
    if (isUniqueViolation(e)) return fail("Cette référence (SKU) existe déjà.", { sku: "Référence déjà utilisée." });
    throw e;
  }
}

/** Ajoute (+) ou retire (−) des exemplaires. Refusé si le résultat serait négatif. */
export async function adjustStock(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = stockAdjustSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez le champ en rouge.", zodFields(parsed.error));
  const { variantId, delta } = parsed.data;
  if (delta === 0) return fail("Indiquez une quantité différente de 0.", { delta: "Indiquez une quantité différente de 0." });
  const updated = await db.$executeRaw`
    UPDATE "product_variants" SET "stock" = "stock" + ${delta}::int, "updatedAt" = now()
    WHERE "id" = ${variantId} AND "stock" + ${delta}::int >= 0`;
  if (updated === 1) return done("Stock mis à jour.");
  const exists = await db.productVariant.findUnique({ where: { id: variantId }, select: { stock: true } });
  return exists ? fail(`Stock insuffisant : il en reste ${exists.stock}.`, { delta: "Le stock ne peut pas passer sous 0." }) : fail("Variante introuvable.");
}
