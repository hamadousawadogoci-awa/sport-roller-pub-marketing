"use server";
// Modification du profil du client connecté. Validation Zod côté serveur ; l'identité vient de la session.
// L'email et le rôle ne sont jamais modifiés ici.
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { profileUpdateSchema } from "@/lib/validation";

export type ProfileFormState = {
  error?: string;
  saved?: boolean;
  fields?: Record<string, string>;
};

function str(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

export async function updateProfileAction(_prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const profile = await requireProfile("/compte/profil");
  const parsed = profileUpdateSchema.safeParse({
    fullName: str(formData, "fullName"),
    phone: str(formData, "phone"),
    zoneSlug: str(formData, "zoneSlug"),
    address: str(formData, "address"),
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
    return { fields };
  }
  const { fullName, phone, zoneSlug, address } = parsed.data;

  let zoneId: string | null = null;
  if (zoneSlug) {
    const zone = await db.zone.findUnique({ where: { slug: zoneSlug }, select: { id: true, isServed: true } });
    if (!zone || !zone.isServed) return { fields: { zoneSlug: "Cette commune n'est pas desservie." } };
    zoneId = zone.id;
  }

  try {
    await db.profile.update({
      where: { id: profile.id },
      data: { fullName, phone: phone ?? null, zoneId, address: address ?? null },
    });
  } catch {
    return { error: "L'enregistrement n'a pas abouti. Réessayez." };
  }
  revalidatePath("/compte", "layout");
  return { saved: true };
}
