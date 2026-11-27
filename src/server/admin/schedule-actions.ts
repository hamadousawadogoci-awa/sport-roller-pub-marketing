"use server";
// Actions serveur d'administration : coachs, créneaux, réservations. Rôle ADMIN revérifié à chaque action.
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { formToObject, type AdminFormState } from "@/lib/admin/form";
import { toFormState } from "./result";
import { saveCoach, saveSession, setSessionStatus, updateBooking } from "./schedule";

export async function saveCoachAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await saveCoach(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin/coachs", "layout");
  return toFormState(result);
}

export async function saveSessionAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await saveSession(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin/calendrier", "layout");
  return toFormState(result);
}

export async function setSessionStatusAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const status = formData.get("status") === "COMPLETED" ? "COMPLETED" : "CANCELLED";
  const result = await setSessionStatus(admin, formData.get("id"), status);
  if (result.ok) revalidatePath("/admin/calendrier", "layout");
  return toFormState(result);
}

export async function updateBookingAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const result = await updateBooking(admin, formToObject(formData));
  if (result.ok) revalidatePath("/admin/calendrier", "layout");
  return toFormState(result);
}
