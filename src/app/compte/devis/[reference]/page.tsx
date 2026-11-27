// Détail d'un devis du client connecté (404 si la référence n'est pas à lui).
// Devis chiffré : « Accepter / Refuser » ; devis accepté : « Payer » (la session serveur prouve la propriété).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QuoteActions from "@/components/quotes/QuoteActions";
import QuotePrice from "@/components/quotes/QuotePrice";
import QuoteStatusBadge from "@/components/quotes/QuoteStatusBadge";
import QuoteTimeline from "@/components/quotes/QuoteTimeline";
import Button from "@/components/ui/Button";
import { requireProfile } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { parseQuoteReferenceParam } from "@/lib/quotes/reference";
import { buildBriefLines, buildTimeline, clientQuoteWhatsappHref } from "@/lib/quotes/tracking";
import { getProfileQuote } from "@/server/quotes-read";

export const metadata: Metadata = { title: "Détail du devis", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  // Format vérifié avant toute requête ; adresse mal formée (ex. « %E0 ») → 404, jamais d'erreur 500.
  const ref = parseQuoteReferenceParam(reference);
  if (!ref) notFound();
  const profile = await requireProfile(`/compte/devis/${encodeURIComponent(ref)}`);
  const quote = await getProfileQuote(profile, ref);
  if (!quote) notFound();

  const brief = buildBriefLines({
    ...quote,
    zones: quote.zones.map((z) => ({ slug: z.zone.slug, quartiers: z.quartiers })),
  });

  return (
    <main>
      <Link href="/compte/devis" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-neon">
        ← Mes devis
      </Link>
      <h1 className="mt-2 break-all font-display text-4xl tracking-wide">Devis {quote.reference}</h1>
      <p className="mt-1 text-lg">{quote.service?.name ?? "Prestation à préciser"}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <QuoteStatusBadge status={quote.status} />
        <span className="text-sm text-muted">Demande faite le {formatDate(quote.createdAt, { weekday: undefined })}</span>
      </div>

      <section aria-labelledby="prix" className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <h2 id="prix" className="font-display text-2xl tracking-wide">
          Prix
        </h2>
        <p className="mt-2 text-xl">
          <QuotePrice status={quote.status} price={quote.price} />
        </p>
        {quote.price !== null && quote.validUntil && (
          <p className="mt-1 text-sm text-muted">Valable jusqu&apos;au {formatDate(quote.validUntil, { weekday: undefined })}</p>
        )}
        <QuoteActions quote={quote} />
      </section>

      <section aria-labelledby="suivi" className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <h2 id="suivi" className="mb-4 font-display text-2xl tracking-wide">
          Suivi
        </h2>
        <QuoteTimeline steps={buildTimeline(quote)} />
      </section>

      <section aria-labelledby="brief" className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <h2 id="brief" className="font-display text-2xl tracking-wide">
          Votre demande
        </h2>
        <dl className="mt-3 space-y-3">
          {brief.map((l) => (
            <div key={l.label}>
              <dt className="text-sm text-muted">{l.label}</dt>
              <dd className="whitespace-pre-line break-words">{l.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button href={clientQuoteWhatsappHref(quote.reference)} target="_blank" rel="noopener noreferrer">
          Écrire sur WhatsApp
        </Button>
        <Button href="/compte/devis" variant="outline">
          Retour à mes devis
        </Button>
      </div>
    </main>
  );
}
