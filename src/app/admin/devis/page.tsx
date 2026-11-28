// Admin — Devis : liste ; le chiffrage, le refus et l'annulation se font sur la fiche de chaque devis.
// Filtre « Annulé » : liste des réservations et demandes annulées (date, motif, acompte encaissé à rembourser).
import Link from "next/link";
import QuotePrice from "@/components/quotes/QuotePrice";
import QuoteStatusBadge from "@/components/quotes/QuoteStatusBadge";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatFCFA, formatPhoneCI } from "@/lib/format";
import { quoteStatusLabels, quoteStatuses } from "@/lib/quotes/status";
import { adminWhatsappHref, buildBriefLines } from "@/lib/quotes/tracking";
import { cancelledQuotesSummary, listQuotesForAdmin, paidAmountOf, parsePage, parseStatusFilter } from "@/server/quotes-read";

type SearchParams = Promise<{ statut?: string; page?: string }>;

const chip = "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold";

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin(); // contrôle du rôle côté serveur, dans la page elle-même
  const params = await searchParams;
  const status = parseStatusFilter(params.statut);
  const [{ items, total, page, pageCount }, cancelled] = await Promise.all([
    listQuotesForAdmin(admin, { status, page: parsePage(params.page) }),
    cancelledQuotesSummary(admin),
  ]);
  const showCancelled = status === "CANCELLED";

  const href = (p: number, s = status) => {
    const qs = new URLSearchParams();
    if (s) qs.set("statut", s);
    if (p > 1) qs.set("page", String(p));
    const str = qs.toString();
    return `/admin/devis${str ? `?${str}` : ""}`;
  };

  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">{showCancelled ? "Réservations annulées" : "Devis"}</h1>
      <p className="mt-1 text-sm text-muted">
        {showCancelled ? `${total} demande${total > 1 ? "s" : ""} ou réservation${total > 1 ? "s" : ""} annulée${total > 1 ? "s" : ""}` : `${total} devis · ouvrez un devis pour le chiffrer`}
      </p>

      <nav aria-label="Filtrer par statut" className="mt-4 flex flex-wrap gap-2">
        <Link
          href={href(1, null)}
          aria-current={status === null ? "page" : undefined}
          className={`${chip} ${status === null ? "border-neon bg-neon text-on-neon" : "border-white/20 hover:border-neon"}`}
        >
          Tous
        </Link>
        {quoteStatuses.map((s) => (
          <Link
            key={s}
            href={href(1, s)}
            aria-current={status === s ? "page" : undefined}
            className={`${chip} ${status === s ? "border-neon bg-neon text-on-neon" : "border-white/20 hover:border-neon"}`}
          >
            {quoteStatusLabels[s]}
            {s === "CANCELLED" && cancelled.count > 0 ? <span className="ml-1.5 tabular-nums opacity-80">({cancelled.count})</span> : null}
          </Link>
        ))}
      </nav>

      {showCancelled && cancelled.paidToRefund > 0 && (
        <p className="mt-4 rounded-2xl border border-amber-300/40 bg-amber-300/10 p-4 text-sm text-amber-200">
          {formatFCFA(cancelled.paidToRefund)} encaissés en ligne sur {cancelled.withPayment} réservation{cancelled.withPayment > 1 ? "s" : ""} annulée
          {cancelled.withPayment > 1 ? "s" : ""} : à rembourser depuis votre compte SasPay, si ce n&apos;est pas déjà fait.
        </p>
      )}

      {items.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-white/10 bg-surface p-5 text-muted">Aucun devis pour ce filtre.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {items.map((q) => {
            const wa = adminWhatsappHref(q.contactPhone, q.reference);
            const brief = buildBriefLines({ ...q, zones: q.zones.map((z) => ({ slug: z.zone.slug, quartiers: z.quartiers })) });
            return (
              <li key={q.reference} className="rounded-2xl border border-white/10 bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/admin/devis/${encodeURIComponent(q.reference)}`} className="break-all font-semibold text-neon hover:underline">
                    {q.reference}
                  </Link>
                  <QuoteStatusBadge status={q.status} />
                </div>
                <p className="mt-1 text-sm text-muted">{formatDateTime(q.createdAt)}</p>
                {q.status === "CANCELLED" && (
                  <dl className="mt-3 grid gap-x-6 gap-y-2 rounded-xl border border-red-400/30 bg-red-400/5 p-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-muted">Annulée le</dt>
                      <dd>{q.cancelledAt ? formatDateTime(q.cancelledAt) : "Date inconnue"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Acompte encaissé</dt>
                      <dd className={paidAmountOf(q) > 0 ? "font-semibold text-amber-200" : undefined}>
                        {paidAmountOf(q) > 0 ? `${formatFCFA(paidAmountOf(q))} — à rembourser` : "Aucun"}
                      </dd>
                    </div>
                    {q.rejectionReason && (
                      <div className="sm:col-span-2">
                        <dt className="text-muted">Motif</dt>
                        <dd className="whitespace-pre-line break-words">{q.rejectionReason}</dd>
                      </div>
                    )}
                  </dl>
                )}
                <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted">Prestation</dt>
                    <dd>{q.service?.name ?? "À préciser"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Client</dt>
                    <dd className="break-words">
                      {q.contactName}
                      {q.company ? ` (${q.company})` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Téléphone</dt>
                    <dd>
                      <a href={`tel:${q.contactPhone}`} className="inline-flex min-h-11 items-center text-neon hover:underline">
                        {formatPhoneCI(q.contactPhone)}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Email</dt>
                    <dd className="break-all">{q.contactEmail ?? "Non renseigné"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Prix</dt>
                    <dd>
                      <QuotePrice status={q.status} price={q.price} />
                    </dd>
                  </div>
                  {brief.map((l) => (
                    <div key={l.label} className={l.label === "Message" ? "sm:col-span-2" : undefined}>
                      <dt className="text-muted">{l.label}</dt>
                      <dd className="whitespace-pre-line break-words">{l.value}</dd>
                    </div>
                  ))}
                </dl>
                {wa && (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-11 items-center rounded-full border border-neon px-4 text-sm font-semibold text-neon hover:bg-neon hover:text-bg"
                  >
                    WhatsApp client<span className="sr-only"> pour {q.reference}</span>
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={href(page - 1)} className={`${chip} border-white/20 hover:border-neon`}>
              ← Précédent
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">
            Page {page} sur {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={href(page + 1)} className={`${chip} border-white/20 hover:border-neon`}>
              Suivant →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </main>
  );
}
