// Payer en ligne (étape 8) : récapitulatif + bouton « Payer » pour un objet du client connecté.
// Adresses : /paiement?commande=CMD-…, /paiement?reservation=RS-…, /paiement?devis=DV-…
// Le montant affiché est lu en base ; il est recalculé de nouveau au moment de payer (startPayment).
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PayButton from "@/components/payment/PayButton";
import Button from "@/components/ui/Button";
import { whatsappHref } from "@/content/contact";
import { requireProfile } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";
import { isOnlinePaymentEnabled } from "@/lib/payment/config";
import { describePayableForProfile, type PayableView } from "@/server/payments";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = { title: "Paiement en ligne", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PARAMS: Record<string, PayableView["kind"]> = { commande: "order", reservation: "booking", devis: "quote" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const entry = Object.entries(PARAMS).find(([key]) => typeof params[key] === "string");
  const kind = entry?.[1];
  const reference = entry ? String(params[entry[0]]).slice(0, 24) : "";
  const profile = await requireProfile(entry ? `/paiement?${entry[0]}=${encodeURIComponent(reference)}` : "/paiement");
  const view = kind ? await describePayableForProfile(profile.id, kind, reference) : null;
  const enabled = isOnlinePaymentEnabled();

  return (
    <Container as="main" className="py-10">
      <RevealTitle as="h1" hero className="font-display text-4xl tracking-wide sm:text-5xl">Paiement en ligne</RevealTitle>
      <div className="mt-6 max-w-2xl space-y-5 rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
        {!view ? (
          <>
            <p>Nous ne retrouvons pas cet élément dans votre compte.</p>
            <Button href="/compte" variant="outline">
              Mon espace client
            </Button>
          </>
        ) : (
          <>
            <div>
              <p className="break-words text-lg font-semibold">{view.label}</p>
              {view.amount !== null ? <p className="mt-1 text-2xl font-semibold">{formatFCFA(view.amount)}</p> : null}
            </div>
            {view.state === "PAID" ? (
              <p>Le paiement de cet élément est déjà enregistré. Merci !</p>
            ) : view.state === "NOT_PAYABLE" ? (
              <p>{view.reason}</p>
            ) : enabled ? (
              <PayButton kind={view.kind} reference={view.reference} amount={view.amount ?? undefined} />
            ) : (
              <p>Le paiement en ligne sera disponible très bientôt. Notre équipe vous contacte pour finaliser, ou écrivez-nous sur WhatsApp.</p>
            )}
            <Button href={whatsappHref(`Bonjour, au sujet de ${view.reference}`)} target="_blank" rel="noopener noreferrer" variant="ghost">
              Une question ? WhatsApp
            </Button>
          </>
        )}
      </div>
    </Container>
  );
}
