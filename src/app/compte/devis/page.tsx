// Mes devis : liste des demandes du client connecté.
import type { Metadata } from "next";
import Link from "next/link";
import QuotePrice from "@/components/quotes/QuotePrice";
import QuoteStatusBadge from "@/components/quotes/QuoteStatusBadge";
import Button from "@/components/ui/Button";
import { requireProfile } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { attachGuestQuotesToProfile } from "@/server/quote-requests";
import { listProfileQuotes } from "@/server/quotes-read";

export const metadata: Metadata = { title: "Mes devis", robots: { index: false } };

export default async function Page() {
  const profile = await requireProfile("/compte/devis");
  // Rattache les devis faits sans compte avec le même email (confirmé) ; jamais par téléphone.
  await attachGuestQuotesToProfile(profile);
  const quotes = await listProfileQuotes(profile);

  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">Mes devis</h1>

      {quotes.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
          <p>Vous n&apos;avez pas encore demandé de devis.</p>
          <Button href="/pub/devis" className="mt-4">
            Demander un devis
          </Button>
        </div>
      ) : (
        <>
          <ul className="mt-6 space-y-4">
            {quotes.map((q) => (
              <li key={q.reference} className="rounded-2xl border border-white/10 bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="break-all font-semibold">{q.reference}</p>
                  <QuoteStatusBadge status={q.status} />
                </div>
                <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted">Prestation</dt>
                    <dd>{q.service?.name ?? "À préciser"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Demande faite le</dt>
                    <dd>{formatDate(q.createdAt, { weekday: undefined })}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Zones</dt>
                    <dd className="break-words">{q.zones.length ? q.zones.map((z) => z.zone.name).join(", ") : "À préciser"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Prix</dt>
                    <dd>
                      <QuotePrice status={q.status} price={q.price} />
                    </dd>
                  </div>
                </dl>
                <Link
                  href={`/compte/devis/${encodeURIComponent(q.reference)}`}
                  className="mt-3 inline-flex min-h-11 items-center font-semibold text-neon hover:underline"
                >
                  {q.status === "PRICED" && q.price !== null
                    ? "Voir et répondre"
                    : q.status === "ACCEPTED" && q.price !== null
                      ? "Voir et payer"
                      : "Voir le détail"}
                  <span className="sr-only"> du devis {q.reference}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <Button href="/pub/devis" variant="outline">
              Nouvelle demande de devis
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
