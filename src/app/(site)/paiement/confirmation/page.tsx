// Retour après paiement (étape 8). L'agrégateur renvoie ici le client avec ?ref=PAY-….
// Cette page N'EST PAS une preuve de paiement : elle affiche seulement l'état enregistré en base,
// lui-même mis à jour uniquement par le webhook signé (règle n° 4). En attente → mise à jour automatique.
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PaymentStatusRefresh from "@/components/payment/PaymentStatusRefresh";
import Button from "@/components/ui/Button";
import { whatsappHref } from "@/content/contact";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { getPaymentReturnView, type PaymentReturnView } from "@/server/payments";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "Suivi de votre paiement",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const objectLabels: Record<PaymentReturnView["objectKind"], string> = {
  SHOP: "Commande",
  COURSE: "Réservation",
  PUB: "Devis",
};

const accountLinks: Record<PaymentReturnView["objectKind"], { href: string; label: string }> = {
  SHOP: { href: "/compte/commandes", label: "Voir mes commandes" },
  COURSE: { href: "/compte/reservations", label: "Voir mes réservations" },
  PUB: { href: "/compte/devis", label: "Voir mes devis" },
};

function Panel({ tone, title, children }: { tone: "ok" | "wait" | "ko"; title: string; children: React.ReactNode }) {
  const border = tone === "ok" ? "border-neon/60" : tone === "wait" ? "border-white/20" : "border-amber-400/60";
  return (
    <section className={`rounded-2xl border ${border} bg-surface p-5 sm:p-6`} aria-labelledby="etat-paiement">
      <h2 id="etat-paiement" className="font-display text-3xl tracking-wide">
        {title}
      </h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const ref = typeof params.ref === "string" ? params.ref.trim().toUpperCase() : "";
  const view = ref ? await getPaymentReturnView(ref) : null;

  return (
    <Container as="main" className="py-10">
      <RevealTitle as="h1" hero className="font-display text-4xl tracking-wide sm:text-5xl">Votre paiement</RevealTitle>
      <div className="mt-6 max-w-2xl space-y-6">
        {!view ? (
          <Panel tone="ko" title="Paiement introuvable">
            <p>Nous ne retrouvons pas ce paiement. Si vous avez été débité, écrivez-nous avec la référence reçue par SMS ou email.</p>
            <Button href={whatsappHref()} target="_blank" rel="noopener noreferrer">
              Nous écrire sur WhatsApp
            </Button>
          </Panel>
        ) : (
          <>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted">{objectLabels[view.objectKind]}</dt>
                <dd className="break-all font-semibold">{view.objectReference}</dd>
              </div>
              <div>
                <dt className="text-muted">Montant</dt>
                <dd className="font-semibold">{formatFCFA(view.amount)}</dd>
              </div>
              <div>
                <dt className="text-muted">Référence du paiement</dt>
                <dd className="break-all">{view.reference}</dd>
              </div>
            </dl>

            {view.status === "SUCCEEDED" ? (
              <Panel tone="ok" title={view.needsReview ? "Paiement reçu" : "Paiement confirmé"}>
                {view.needsReview ? (
                  <p>Nous avons bien reçu votre paiement. Notre équipe vérifie un détail et vous contacte très vite.</p>
                ) : (
                  <p>Merci ! Votre paiement est confirmé. Vous allez recevoir une confirmation par email.</p>
                )}
                {view.confirmedAt ? <p className="text-sm text-muted">Confirmé le {formatDateTime(view.confirmedAt)}.</p> : null}
                <Button href={accountLinks[view.objectKind].href} variant="outline">
                  {accountLinks[view.objectKind].label}
                </Button>
              </Panel>
            ) : view.status === "PENDING" ? (
              <Panel tone="wait" title="Paiement en attente de confirmation">
                <p>
                  Si vous avez validé le paiement sur votre téléphone, la confirmation arrive en général en moins d&apos;une minute.
                  Ne payez pas une deuxième fois.
                </p>
                <PaymentStatusRefresh />
              </Panel>
            ) : (
              <Panel tone="ko" title={view.status === "EXPIRED" ? "Délai de paiement dépassé" : "Paiement non abouti"}>
                <p>Aucun paiement n&apos;a été confirmé. Vous pouvez réessayer depuis votre espace client, ou nous écrire sur WhatsApp.</p>
                <div className="flex flex-wrap gap-3">
                  <Button href={accountLinks[view.objectKind].href}>{accountLinks[view.objectKind].label}</Button>
                  <Button href={whatsappHref()} target="_blank" rel="noopener noreferrer" variant="outline">
                    WhatsApp
                  </Button>
                </div>
              </Panel>
            )}
          </>
        )}
      </div>
    </Container>
  );
}
