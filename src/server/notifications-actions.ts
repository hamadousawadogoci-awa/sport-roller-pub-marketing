"use server";
// Marquer des notifications comme lues. Le client vient de la session ; seules SES notifications sont touchées.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { db } from "@/lib/db";

const idSchema = z.string().regex(/^[A-Za-z0-9_-]{10,40}$/);

export async function markNotificationRead(formData: FormData): Promise<void> {
  const profile = await requireProfile("/compte/notifications");
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return;
  await db.notification.updateMany({ where: { id: id.data, profileId: profile.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/compte", "layout");
}

export async function markAllNotificationsRead(): Promise<void> {
  const profile = await requireProfile("/compte/notifications");
  await db.notification.updateMany({ where: { profileId: profile.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/compte", "layout");
}
