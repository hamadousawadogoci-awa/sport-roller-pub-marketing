// Administration — vue d'ensemble : ce qui attend une action, avec un lien vers chaque rubrique.
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDashboardCounts } from "@/server/admin/content";

export default async function Page() {
  const admin = await requireAdmin();
  const c = await getDashboardCounts(admin);
  const todo = [
    { label: "Devis à chiffrer", value: c.quotesToPrice, href: "/admin/devis?statut=REQUESTED" },
    { label: "Commandes payées à traiter", value: c.ordersToHandle, href: "/admin/commandes?statut=PAID" },
    { label: "Réservations en attente", value: c.bookingsPending, href: "/admin/calendrier" },
    { label: "Paiements en attente", value: c.paymentsPending, href: "/admin/paiements?statut=PENDING" },
    { label: "Messages à traiter", value: c.contactsNew, href: "/admin/demandes" },
    { label: "Variantes à stock bas (3 ou moins)", value: c.lowStock, href: "/admin/produits" },
    { label: "Créneaux à venir", value: c.upcomingSessions, href: "/admin/calendrier" },
    { label: "Comptes clients", value: c.clients, href: "/admin/clients" },
  ];

  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">Vue d&apos;ensemble</h1>
      <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {todo.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className="block h-full rounded-2xl border border-white/10 bg-surface p-4 hover:border-neon">
              <p className="font-display text-4xl text-neon">{s.value}</p>
              <p className="text-sm text-muted">{s.label}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
