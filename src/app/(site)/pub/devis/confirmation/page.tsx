// Confirmation du devis instantané. SasPay renvoie ici le client avec ?ref=PAY-… après un paiement réussi.
// Cette page N'EST PAS une preuve de paiement : elle lit l'état en base, mis à jour uniquement par le webhook
// signé (règle n° 4). En attente → mise à jour automatique. Aucune donnée personnelle affichée.
import type { Metadata } from "next";
import ClearPendingQuote from "@/components/booking/ClearPendingQuote";
import ContactHelp from "@/components/booking/ContactHelp";
import Container from "@/components/layout/Container";
import PaymentStatusRefresh from "@/components/payment/PaymentStatusRefresh";
import Button from "@/components/ui/Button";
import { RevealTitle } from "@/components/ui/Reveal";
import { formatFCFA } from "@/lib/format";
import { instantRecapLines } from "@/lib/quotes/instant-details";
import { getInstantConfirmationView } from "@/server/instant-quotes";

export const metadata: Metadata = {
  title: "Confirmation de votre réservation",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const ref = typeof params.ref === "string" ? params.ref.trim().toUpperCase() : "";
  const view = ref ? await getInstantConfirmationView(ref) : null;

  if (!view) {
    return (
      <Container as="main" className="max-w-3xl py-10">
        <RevealTitle as="h1" hero className="font-display text-4xl tracking-wide sm:text-5xl">
          Réservation introuvable
        </RevealTitle>
        <p className="mt-4">Nous ne retrouvons pas ce paiement. Si vous avez été débité, contactez-nous avec la référence reçue par SMS ou email.</p>
        <ContactHelp />
      </Container>
    );
  }

  const lines = instantRecapLines(view.details, {
    zones: view.zones,
    otherLocation: view.otherLocation,
    desiredDate: view.desiredDate,
    depositPaid: view.confirmed,
  });
  const failed = view.paymentStatus === "FAILED" || view.paymentStatus === "CANCELLED" || view.paymentStatus === "EXPIRED";

  return (
    <Container as="main" className="max-w-3xl py-10">
      {view.confirmed ? <ClearPendingQuote reference={view.reference} /> : null}
      <p className="text-sm font-semibold uppercase tracking-widest text-neon">
        {view.confirmed ? "Réservation confirmée" : failed ? "Paiement non abouti" : "Paiement en cours de vérification"}
      </p>
      <RevealTitle as="h1" hero className="mt-2 break-all font-display text-5xl leading-none tracking-wide sm:text-6xl">
        {view.reference}
      </RevealTitle>

      <section
        className={`devis-enter mt-6 rounded-3xl border bg-surface p-5 sm:p-8 ${view.confirmed ? "border-neon/60 shadow-neon" : failed ? "border-amber-400/60" : "border-white/20"}`}
        aria-live="polite"
      >
        {view.confirmed ? (
          <>
            <p className="font-display text-3xl tracking-wide text-neon">Merci ! Votre créneau est réservé.</p>
            <p className="mt-2">
              Acompte de {formatFCFA(view.amount)} reçu. Vous allez recevoir un email de confirmation ; notre équipe vous contacte pour préparer votre campagne.
            </p>
          </>
        ) : failed ? (
          <>
            <p className="font-display text-3xl tracking-wide">Aucun paiement n&apos;a été confirmé</p>
            <p className="mt-2">Votre demande reste enregistrée. Vous pouvez réessayer le paiement de l&apos;acompte.</p>
            <Button href="/pub/devis" className="mt-4">
              Réessayer le paiement
            </Button>
          </>
        ) : (
          <>
            <p className="font-display text-3xl tracking-wide">Paiement en attente de confirmation</p>
            <p className="mt-2">
              Si vous avez validé le paiement sur votre téléphone, la confirmation arrive en général en moins d&apos;une minute. Ne payez pas une deuxième fois.
            </p>
            <div className="mt-4">
              <PaymentStatusRefresh />
            </div>
          </>
        )}
      </section>

      <h2 className="mt-8 font-display text-3xl tracking-wide">Récapitulatif</h2>
      <dl className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-surface">
        <div className="flex flex-wrap justify-between gap-x-4 px-4 py-2.5">
          <dt className="text-sm text-muted">Numéro de réservation</dt>
          <dd className="break-all font-semibold">{view.reference}</dd>
        </div>
        {lines.map((l) => (
          <div key={l.label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-2.5">
            <dt className="text-sm text-muted">{l.label}</dt>
            <dd className={`max-w-full break-words text-right ${l.strong ? "font-display text-2xl tracking-wide text-neon" : ""}`}>{l.value}</dd>
          </div>
        ))}
        <div className="flex flex-wrap justify-between gap-x-4 px-4 py-2.5">
          <dt className="text-sm text-muted">Référence du paiement</dt>
          <dd className="break-all text-sm">{view.paymentReference}</dd>
        </div>
      </dl>

      <ContactHelp reference={view.reference} />
    </Container>
  );
}
