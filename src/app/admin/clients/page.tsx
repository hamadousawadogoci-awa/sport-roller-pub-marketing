// Admin — Clients : recherche et liste (lecture seule ; le rôle ADMIN se donne avec npm run admin:promote).
import { chipOn, Empty, PageTitle, Pager, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatPhoneCI } from "@/lib/format";
import { listClientsAdmin } from "@/server/admin/content";
import { parsePageParam } from "@/server/admin/orders";

const roleLabels = { CLIENT: "Client", COACH: "Coach", ADMIN: "Administrateur" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const { items, total, page, pageCount } = await listClientsAdmin(admin, { q, page: parsePageParam(sp.page) });
  const href = (p: number) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (p > 1) qs.set("page", String(p));
    return `/admin/clients${qs.size ? `?${qs}` : ""}`;
  };

  return (
    <main>
      <PageTitle title="Clients" subtitle={`${total} compte${total > 1 ? "s" : ""}`} />
      <form role="search" action="/admin/clients" className="mt-4 flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="q" className="text-sm font-semibold">Nom, email ou téléphone</label>
          <input id="q" name="q" type="search" maxLength={60} defaultValue={q} className="mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-surface px-4 py-2 text-text focus:border-neon" />
        </div>
        <button type="submit" className={chipOn}>Rechercher</button>
      </form>

      {items.length === 0 ? (
        <Empty>Aucun compte trouvé.</Empty>
      ) : (
        <ul className="mt-6 space-y-3">
          {items.map((c) => (
            <li key={c.id} className="rounded-2xl border border-white/10 bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{c.fullName || "Nom non renseigné"}</span>
                <StatusPill label={roleLabels[c.role]} tone={c.role === "ADMIN" ? "ok" : "muted"} />
              </div>
              <p className="break-all text-sm">
                <a href={`mailto:${c.email}`} className="inline-flex min-h-11 items-center text-neon hover:underline">{c.email}</a>
                {c.phone && <span className="text-muted"> · {formatPhoneCI(c.phone)}</span>}
              </p>
              <p className="text-sm text-muted">
                {c._count.orders} commandes · {c._count.bookings} réservations · {c._count.quotes} devis · inscrit le {formatDateTime(c.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pageCount={pageCount} hrefFor={href} />
    </main>
  );
}
