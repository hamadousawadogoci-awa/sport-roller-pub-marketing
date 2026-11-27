"use server";
// Actions serveur d'administration : produits, variantes, stock. Rôle ADMIN revérifié à chaque action.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { formToObject, type AdminFormState } from "@/lib/admin/form";
import { toFormState } from "./result";
import { adjustStock, saveProduct, saveVariant } from "./shop";

export async function saveProductAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await saveProduct(admin, formToObject(formData));
  if (result.ok) revalidatePath("/boutique", "layout");
  if (result.ok) revalidatePath("/admin/produits", "layout");
  return toFormState(result);
}

export async function saveVariantAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await saveVariant(admin, formToObject(formData));
  if (result.ok) revalidatePath("/boutique", "layout");
  if (result.ok) revalidatePath("/admin/produits", "layout");
  return toFormState(result);
}

export async function adjustStockAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await adjustStock(admin, formToObject(formData));
  if (result.ok) revalidatePath("/boutique", "layout");
  if (result.ok) revalidatePath("/admin/produits", "layout");
  return toFormState(result);
}
