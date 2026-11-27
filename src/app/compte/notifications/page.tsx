// Mes notifications : messages envoyés au client connecté, avec « marquer comme lu ».
import type { Metadata } from "next";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { markAllNotificationsRead, markNotificationRead } from "@/server/notifications-actions";
import { listProfileNotifications } from "@/server/notifications-read";

export const metadata: Metadata = { title: "Mes notifications", robots: { index: false } };

const smallBtn =
  "inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 text-sm font-semibold hover:border-neon hover:text-neon";

export default async function Page() {
  const profile = await requireProfile("/compte/notifications");
  const items = await listProfileNotifications(profile);
  const unread = items.filter((n) => !n.read).length;

  return (
    <main>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl tracking-wide">Mes notifications</h1>
        {unread > 0 && (
          <form action={markAllNotificationsRead}>
            <button type="submit" className={smallBtn}>Tout marquer comme lu</button>
          </form>
        )}
      </div>

      {items.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">Aucune notification pour le moment.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {items.map((n) => (
            <li
              key={n.id}
              className={`rounded-2xl border bg-surface p-4 sm:p-5 ${n.read ? "border-white/10" : "border-neon/50"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {!n.read && <span className="mr-2 rounded-full bg-neon px-2 py-0.5 text-xs font-bold text-bg">Nouveau</span>}
                  {n.subject}
                </p>
                <p className="text-sm text-muted">{formatDateTime(n.createdAt)}</p>
              </div>
              <p className="mt-2 whitespace-pre-line break-words text-sm text-muted">{n.body}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                {n.href && (
                  <Link href={n.href} className={smallBtn}>Voir le détail</Link>
                )}
                {!n.read && (
                  <form action={markNotificationRead}>
                    <input type="hidden" name="id" value={n.id} />
                    <button type="submit" className={smallBtn}>Marquer comme lu</button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
