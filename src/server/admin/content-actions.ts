"use server";
// Actions serveur d'administration : actualités, demandes de contact. Rôle ADMIN revérifié à chaque action.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { formToObject, type AdminFormState } from "@/lib/admin/form";
import { deleteArticle, markContactHandled, saveArticle } from "./content";
import { toFormState } from "./result";

export async function saveArticleAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await saveArticle(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin/actualites", "layout");
  if (result.ok) revalidatePath("/roller/actualites", "layout");
  return toFormState(result);
}

export async function deleteArticleAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await deleteArticle(admin, formData.get("id"));
  if (result.ok) revalidatePath("/admin/actualites", "layout");
  if (result.ok) revalidatePath("/roller/actualites", "layout");
  return toFormState(result);
}

export async function markContactHandledAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await markContactHandled(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin/demandes");
  return toFormState(result);
}
