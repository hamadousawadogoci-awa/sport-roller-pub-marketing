// Espace client : réservé aux personnes connectées (vérifié côté serveur).
import type { Metadata } from "next";
import PrivateBar from "@/components/layout/PrivateBar";
import { requireProfile } from "@/lib/auth";
import { countUnreadNotifications } from "@/server/notifications-read";

export const metadata: Metadata = { robots: { index: false } };

const links = [
  { href: "/compte", label: "Accueil" },
  { href: "/compte/devis", label: "Mes devis" },
  { href: "/compte/reservations", label: "Réservations" },
  { href: "/compte/commandes", label: "Commandes" },
  { href: "/compte/paiements", label: "Paiements" },
  { href: "/compte/notifications", label: "Notifications" },
  { href: "/compte/profil", label: "Profil" },
];

export default async function CompteLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  const unread = await countUnreadNotifications(profile);
  const base = links.map((l) =>
    l.href === "/compte/notifications" && unread > 0
      ? { ...l, label: `Notifications (${unread > 99 ? "99+" : unread})` }
      : l,
  );
  const allLinks = profile.role === "ADMIN" ? [...base, { href: "/admin", label: "Administration" }] : base;
  return (
    <>
      <PrivateBar title="Mon compte" name={profile.fullName || profile.email} links={allLinks} />
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">{children}</div>
    </>
  );
}
