// Suivi d'un devis SANS compte, par lien secret (étape 5, lot F).
// Le jeton de l'URL est comparé par son empreinte SHA-256 ; jeton inconnu ou mal formé → 404 (même réponse).
// Page dynamique, jamais mise en cache, non indexée, sans référent (le jeton ne doit pas fuiter vers un autre site).
// Actions : « Accepter / Refuser » un devis chiffré, puis « Payer » une fois accepté (montant recalculé côté serveur) ;
// le jeton de l'URL prouve la propriété côté serveur. Aucun acompte.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/layout/Container";
import QuoteActions from "@/components/quotes/QuoteActions";
import QuotePrice from "@/components/quotes/QuotePrice";
import QuoteStatusBadge from "@/components/quotes/QuoteStatusBadge";
import QuoteTimeline from "@/components/quotes/QuoteTimeline";
import Button from "@/components/ui/Button";
import { formatDate, formatDateTime } from "@/lib/format";
import { buildTimeline, clientQuoteWhatsappHref } from "@/lib/quotes/tracking";
import { getQuoteByGuestToken } from "@/server/quotes-read";
import { RevealTitle } from "@/components/ui/Reveal";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Suivi de votre demande de devis",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

const card = "rounded-2xl border border-white/10 bg-surface p-5";

export default async function Page({ params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  const quote = await getQuoteByGuestToken(jeton);
  if (!quote) notFound();

  const zones = quote.zones.map((z) => (z.quartiers.length ? `${z.zone.name} (${z.quartiers.join(", ")})` : z.zone.name));

  return (
    <main>
      <Container className="max-w-3xl pb-16">
        <p className="text-sm font-semibold uppercase tracking-widest text-neon">Suivi de devis</p>
        <RevealTitle as="h1" hero className="mt-2 break-all font-display text-4xl tracking-wide sm:text-5xl">Demande {quote.reference}</RevealTitle>
        <p className="mt-1 text-lg">{quote.service?.name ?? "Prestation à préciser"}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <QuoteStatusBadge status={quote.status} />
          <span className="text-sm text-muted">Demande faite le {formatDateTime(quote.createdAt)} (heure d&apos;Abidjan)</span>
        </div>

        <section aria-labelledby="prix" className={`mt-6 ${card}`}>
          <h2 id="prix" className="font-display text-2xl tracking-wide">
            Prix
          </h2>
          <p className="mt-2 text-xl">
            <QuotePrice status={quote.status} price={quote.price} />
          </p>
          {quote.price !== null && quote.validUntil && (
            <p className="mt-1 text-sm text-muted">Valable jusqu&apos;au {formatDate(quote.validUntil, { weekday: undefined })}</p>
          )}
          <QuoteActions quote={quote} token={jeton} />
        </section>

        <section aria-labelledby="suivi" className={`mt-6 ${card}`}>
          <h2 id="suivi" className="mb-4 font-display text-2xl tracking-wide">
            Où en est votre demande
          </h2>
          <QuoteTimeline steps={buildTimeline(quote)} />
        </section>

        <section aria-labelledby="details" className={`mt-6 ${card}`}>
          <h2 id="details" className="font-display text-2xl tracking-wide">
            Votre demande
          </h2>
          <dl className="mt-3 space-y-3">
            <div>
              <dt className="text-sm text-muted">Téléphone</dt>
              <dd className="break-words">{quote.maskedPhone}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Zones</dt>
              <dd className="break-words">{zones.length ? zones.join(" • ") : "Non précisées"}</dd>
            </div>
            {quote.otherLocation && (
              <div>
                <dt className="text-sm text-muted">Autre lieu</dt>
                <dd className="break-words">{quote.otherLocation}</dd>
              </div>
            )}
          </dl>
        </section>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button href={clientQuoteWhatsappHref(quote.reference)} target="_blank" rel="noopener noreferrer" size="lg">
            Écrire sur WhatsApp
          </Button>
        </div>

        <aside aria-labelledby="compte" className="mt-8 rounded-2xl border border-neon/30 p-5">
          <h2 id="compte" className="font-display text-2xl tracking-wide">
            Retrouvez tous vos devis
          </h2>
          <p className="mt-2 text-muted">
            Créez un compte avec la même adresse email que dans votre demande : vos devis apparaîtront dans votre espace
            client, rubrique « Mes devis ».
          </p>
          <Link href="/inscription" className="mt-3 inline-flex min-h-11 items-center font-semibold text-neon underline underline-offset-4">
            Créer mon compte
          </Link>
        </aside>

        <p className="mt-6 text-sm text-muted">
          Cette page est privée : toute personne qui possède ce lien peut voir l&apos;état de la demande. Ne le partagez pas.
        </p>
      </Container>
    </main>
  );
}
