// Admin — Coachs : liste.
import Link from "next/link";
import { Empty, PageTitle, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatPhoneCI } from "@/lib/format";
import { listCoachesAdmin } from "@/server/admin/schedule";

export default async function Page() {
  const admin = await requireAdmin();
  const coaches = await listCoachesAdmin(admin);
  return (
    <main>
      <PageTitle title="Coachs" subtitle={`${coaches.length} coach${coaches.length > 1 ? "s" : ""}`} action={{ href: "/admin/coachs/nouveau", label: "Ajouter un coach" }} />
      {coaches.length === 0 ? (
        <Empty>Aucun coach pour le moment.</Empty>
      ) : (
        <ul className="mt-6 space-y-3">
          {coaches.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/coachs/${c.id}`} className="block rounded-2xl border border-white/10 bg-surface p-4 hover:border-neon">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{c.displayName}</span>
                  <StatusPill label={c.isActive ? "Actif" : "Inactif"} tone={c.isActive ? "ok" : "muted"} />
                </div>
                <p className="text-sm text-muted">
                  {c.phone ? formatPhoneCI(c.phone) : "Téléphone non renseigné"} · {c._count.sessions} créneaux
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
