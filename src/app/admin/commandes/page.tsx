// Admin — Commandes : liste filtrable par statut et par type.
import Link from "next/link";
import { chipOff, chipOn, Empty, PageTitle, Pager, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { fulfillmentLabels, orderStatusLabel, orderStatuses, orderStatusLabels } from "@/lib/shop/status";
import { listOrdersAdmin, parseKindFilter, parseOrderStatusFilter, parsePageParam } from "@/server/admin/orders";

type SP = Promise<{ statut?: string; type?: string; page?: string }>;
const kindLabels = { PUB: "Publicité", SHOP: "Boutique", COURSE: "Cours" } as const;

export default async function Page({ searchParams }: { searchParams: SP }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const status = parseOrderStatusFilter(sp.statut);
  const kind = parseKindFilter(sp.type);
  const { items, total, page, pageCount } = await listOrdersAdmin(admin, { status, kind, page: parsePageParam(sp.page) });

  const href = (p: number, s = status, k = kind) => {
    const qs = new URLSearchParams();
    if (s) qs.set("statut", s);
    if (k) qs.set("type", k);
    if (p > 1) qs.set("page", String(p));
    return `/admin/commandes${qs.size ? `?${qs}` : ""}`;
  };

  return (
    <main>
      <PageTitle title="Commandes" subtitle={`${total} commande${total > 1 ? "s" : ""}`} />
      <nav aria-label="Filtrer par statut" className="mt-4 flex flex-wrap gap-2">
        <Link href={href(1, null)} aria-current={status === null ? "page" : undefined} className={status === null ? chipOn : chipOff}>Toutes</Link>
        {orderStatuses.map((s) => (
          <Link key={s} href={href(1, s)} aria-current={status === s ? "page" : undefined} className={status === s ? chipOn : chipOff}>
            {orderStatusLabels[s]}
          </Link>
        ))}
      </nav>
      <nav aria-label="Filtrer par type" className="mt-2 flex flex-wrap gap-2">
        <Link href={href(1, status, null)} aria-current={kind === null ? "page" : undefined} className={kind === null ? chipOn : chipOff}>Tous types</Link>
        {(Object.keys(kindLabels) as (keyof typeof kindLabels)[]).map((k) => (
          <Link key={k} href={href(1, status, k)} aria-current={kind === k ? "page" : undefined} className={kind === k ? chipOn : chipOff}>
            {kindLabels[k]}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <Empty>Aucune commande pour ce filtre.</Empty>
      ) : (
        <ul className="mt-6 space-y-3">
          {items.map((o) => (
            <li key={o.reference}>
              <Link href={`/admin/commandes/${o.reference}`} className="block rounded-2xl border border-white/10 bg-surface p-4 hover:border-neon">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{o.reference}</span>
                  <StatusPill label={orderStatusLabel(o.status, o.fulfillmentMode)} tone={o.status === "PAID" ? "ok" : o.status === "PENDING_PAYMENT" ? "warn" : "muted"} />
                  <span className="text-sm text-muted">{kindLabels[o.kind]}</span>
                </div>
                <p className="mt-1 text-sm">
                  {o.contactName} · <span className="font-semibold text-neon">{formatFCFA(o.totalAmount)}</span>
                  {o.fulfillmentMode && ` · ${fulfillmentLabels[o.fulfillmentMode]}`}
                </p>
                <p className="text-sm text-muted">{formatDateTime(o.createdAt)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pageCount={pageCount} hrefFor={(p) => href(p)} />
    </main>
  );
}
