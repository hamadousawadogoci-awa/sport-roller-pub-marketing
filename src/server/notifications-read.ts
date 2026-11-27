// Lecture des notifications du client connecté (sans « use server »). Jamais l'erreur interne ni l'identifiant.
import { db } from "@/lib/db";

export type ClientNotification = {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
  read: boolean;
  href: string | null;
};

const hrefByType: Record<string, string> = {
  order: "/compte/commandes",
  quote: "/compte/devis",
  booking: "/compte/reservations",
};

export async function listProfileNotifications(profile: { id: string }, limit = 50): Promise<ClientNotification[]> {
  const rows = await db.notification.findMany({
    where: { profileId: profile.id },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, subject: true, body: true, createdAt: true, readAt: true, meta: true },
  });
  return rows.map((n) => {
    const type = (n.meta as { type?: unknown } | null)?.type;
    return {
      id: n.id,
      subject: n.subject ?? "Notification",
      body: n.body,
      createdAt: n.createdAt.toISOString(),
      read: n.readAt !== null,
      href: typeof type === "string" ? (hrefByType[type] ?? null) : null,
    };
  });
}

export async function countUnreadNotifications(profile: { id: string }): Promise<number> {
  return db.notification.count({ where: { profileId: profile.id, readAt: null } });
}
