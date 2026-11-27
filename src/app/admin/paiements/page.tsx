// Admin — Paiements : LECTURE SEULE. Aucune action ; les données brutes du fournisseur (rawWebhook) ne sont jamais lues.
import Link from "next/link";
import { chipOff, chipOn, Empty, PageTitle, Pager, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { listPaymentsAdmin, parsePaymentStatus } from "@/server/admin/content";
import { parsePageParam } from "@/server/admin/orders";
import { paymentMethodLabels, paymentStatusLabels, type PaymentStatusValue } from "@/server/payments-read";

export default async function Page({ searchParams }: { searchParams: Promise<{ statut?: string; page?: string }> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const status = parsePaymentStatus(sp.statut);
  const { items, total, page, pageCount } = await listPaymentsAdmin(admin, { status, page: parsePageParam(sp.page) });
  const href = (p: number, s = status) => {
    const qs = new URLSearchParams();
    if (s) qs.set("statut", s);
    if (p > 1) qs.set("page", String(p));
    return `/admin/paiements${qs.size ? `?${qs}` : ""}`;
  };

  return (
    <main>
      <PageTitle title="Paiements" subtitle={`Lecture seule · ${total} paiement${total > 1 ? "s" : ""}. Un paiement n'est confirmé que par le fournisseur.`} />
      <nav aria-label="Filtrer par statut" className="mt-4 flex flex-wrap gap-2">
        <Link href={href(1, null)} aria-current={status === null ? "page" : undefined} className={status === null ? chipOn : chipOff}>Tous</Link>
        {(Object.keys(paymentStatusLabels) as PaymentStatusValue[]).map((s) => (
          <Link key={s} href={href(1, s)} aria-current={status === s ? "page" : undefined} className={status === s ? chipOn : chipOff}>
            {paymentStatusLabels[s]}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <Empty>Aucun paiement pour ce filtre.</Empty>
      ) : (
        <ul className="mt-6 space-y-3">
          {items.map((p) => (
            <li key={p.reference} className="rounded-2xl border border-white/10 bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="break-all font-semibold">{p.reference}</span>
                <StatusPill label={paymentStatusLabels[p.status]} tone={p.status === "SUCCEEDED" ? "ok" : p.status === "PENDING" ? "warn" : "bad"} />
              </div>
              <p className="mt-1 text-sm">
                <span className="font-semibold text-neon">{formatFCFA(p.amount)}</span> · {p.method ? (paymentMethodLabels[p.method] ?? p.method) : p.provider} · {p.order.contactName}
              </p>
              <p className="text-sm text-muted">
                Créé le {formatDateTime(p.createdAt)}
                {p.confirmedAt && ` · confirmé le ${formatDateTime(p.confirmedAt)}`}
              </p>
              <Link href={`/admin/commandes/${p.order.reference}`} className="inline-flex min-h-11 items-center text-sm text-neon hover:underline">
                Commande {p.order.reference}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pageCount={pageCount} hrefFor={(p) => href(p)} />
    </main>
  );
}
