"use server";
// Actions serveur d'administration : devis. Chaque action revérifie le rôle ADMIN côté serveur (requireAdmin) avant tout.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { formToObject, type AdminFormState } from "@/lib/admin/form";
import { cancelQuote, priceQuote, rejectQuote, setQuoteNote } from "./quotes";
import { toFormState } from "./result";

export async function priceQuoteAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await priceQuote(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin", "layout");
  return toFormState(result);
}

export async function rejectQuoteAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await rejectQuote(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin", "layout");
  return toFormState(result);
}

export async function cancelQuoteAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await cancelQuote(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin", "layout");
  return toFormState(result);
}

export async function saveQuoteNoteAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await setQuoteNote(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin/devis", "layout");
  return toFormState(result);
}
