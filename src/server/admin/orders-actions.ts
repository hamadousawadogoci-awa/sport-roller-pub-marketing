"use server";
// Actions serveur d'administration : commandes. Rôle ADMIN revérifié à chaque action.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { formToObject, type AdminFormState } from "@/lib/admin/form";
import { updateOrderStatus } from "./orders";
import { toFormState } from "./result";

export async function updateOrderStatusAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await updateOrderStatus(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin", "layout");
  return toFormState(result);
}
