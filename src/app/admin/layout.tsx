// Administration : réservée au rôle ADMIN, contrôlé côté serveur à chaque affichage (CLAUDE.md §8).
// Chaque page et chaque action serveur d'administration appelle aussi requireAdmin() (un layout n'est pas rejoué à chaque action).
import type { Metadata } from "next";
import SkipLink from "@/components/layout/SkipLink";
import PrivateBar from "@/components/layout/PrivateBar";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

const links = [
  { href: "/admin", label: "Vue d'ensemble" },
  { href: "/admin/devis", label: "Devis" },
  { href: "/admin/prestations", label: "Prestations" },
  { href: "/admin/commandes", label: "Commandes" },
  { href: "/admin/produits", label: "Produits" },
  { href: "/admin/calendrier", label: "Calendrier" },
  { href: "/admin/cours", label: "Formules" },
  { href: "/admin/coachs", label: "Coachs" },
  { href: "/admin/paiements", label: "Paiements" },
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/actualites", label: "Actualités" },
  { href: "/admin/demandes", label: "Demandes" },
  { href: "/compte", label: "Mon compte" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <SkipLink />
      <PrivateBar title="Administration" name={admin.fullName || admin.email} links={links} />
      <div id="contenu" className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">{children}</div>
    </>
  );
}
