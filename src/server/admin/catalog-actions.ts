"use server";
// Actions serveur d'administration : prestations, options, formules de cours. Rôle ADMIN revérifié à chaque action.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { formToObject, type AdminFormState } from "@/lib/admin/form";
import { deleteServiceOption, saveServiceOption, updateCourseType, updateService } from "./catalog";
import { toFormState } from "./result";

/** Rafraîchit la page d'administration et toutes les pages publiques qui affichent prestations et formules. */
function revalidatePublic(adminPath: string) {
  revalidatePath(adminPath);
  revalidatePath("/", "layout");
}

export async function updateServiceAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await updateService(admin, formToObject(formData));
  if (result.ok) revalidatePublic("/admin/prestations");
  return toFormState(result);
}

export async function saveServiceOptionAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await saveServiceOption(admin, formToObject(formData));
  if (result.ok) revalidatePublic("/admin/prestations");
  return toFormState(result);
}

export async function deleteServiceOptionAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await deleteServiceOption(admin, formData.get("id"));
  if (result.ok) revalidatePublic("/admin/prestations");
  return toFormState(result);
}

export async function updateCourseTypeAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await updateCourseType(admin, formToObject(formData));
  if (result.ok) revalidatePublic("/admin/cours");
  return toFormState(result);
}
