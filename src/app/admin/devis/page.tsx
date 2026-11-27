// Admin — Devis : liste ; le chiffrage et le refus se font sur la fiche de chaque devis.
import Link from "next/link";
import QuotePrice from "@/components/quotes/QuotePrice";
import QuoteStatusBadge from "@/components/quotes/QuoteStatusBadge";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatPhoneCI } from "@/lib/format";
import { quoteStatusLabels, quoteStatuses } from "@/lib/quotes/status";
import { adminWhatsappHref, buildBriefLines } from "@/lib/quotes/tracking";
import { listQuotesForAdmin, parsePage, parseStatusFilter } from "@/server/quotes-read";

type SearchParams = Promise<{ statut?: string; page?: string }>;

const chip = "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold";

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin(); // contrôle du rôle côté serveur, dans la page elle-même
  const params = await searchParams;
  const status = parseStatusFilter(params.statut);
  const { items, total, page, pageCount } = await listQuotesForAdmin(admin, { status, page: parsePage(params.page) });

  const href = (p: number, s = status) => {
    const qs = new URLSearchParams();
    if (s) qs.set("statut", s);
    if (p > 1) qs.set("page", String(p));
    const str = qs.toString();
    return `/admin/devis${str ? `?${str}` : ""}`;
  };

  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">Devis</h1>
      <p className="mt-1 text-sm text-muted">{total} devis · ouvrez un devis pour le chiffrer</p>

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
          </Link>
        ))}
      </nav>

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
