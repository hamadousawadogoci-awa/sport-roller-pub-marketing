// Devis instantané : le client chiffre sa campagne, réserve et paie l'acompte en moins de 2 minutes.
// Page statique : tout le calcul affiché est indicatif, le serveur recalcule le prix à l'envoi (règle n° 2)
// et la réservation n'est confirmée que par le webhook signé du paiement (règle n° 4).
// Les projets hors tarif (autres prestations) gardent le formulaire sur mesure, sans paiement (règle n° 3).
import type { Metadata } from "next";
import { Suspense } from "react";
import FreeQuoteForm from "@/components/booking/FreeQuoteForm";
import InstantQuote from "@/components/booking/InstantQuote";
import Container from "@/components/layout/Container";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "Devis flyers et réservation en ligne à Abidjan",
  description:
    "Calculez tout de suite le prix de votre distribution de flyers à Abidjan : nombre d'agents, réduction jusqu'à 30 %, acompte payé en ligne par Mobile Money. Hôtesses et caravane publicitaire.",
  alternates: { canonical: "/pub/devis" },
};

export default function Page() {
  return (
    <main>
      <Container as="section" className="max-w-3xl pb-16 pt-8 sm:pt-12">
        <p className="text-sm font-semibold uppercase tracking-widest text-neon">Devis instantané</p>
        <RevealTitle as="h1" hero className="mt-2 font-display text-5xl leading-none tracking-wide sm:text-7xl">
          Votre prix en 10&nbsp;secondes
        </RevealTitle>
        <p className="mt-3 max-w-xl text-muted">
          Indiquez votre quantité, choisissez votre formule, réservez votre créneau avec un acompte de 30&nbsp;%. Moins de 2&nbsp;minutes.
        </p>

        <div className="mt-8">
          <InstantQuote />
        </div>

        <details className="group mt-8 rounded-2xl border border-white/10 bg-surface">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 font-semibold text-text marker:hidden">
            <span>Un autre projet ? Demande sur mesure</span>
            <span aria-hidden="true" className="text-2xl text-neon motion-safe:transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="px-2 pb-4 sm:px-4">
            <p className="px-3 pb-4 text-sm text-muted">
              Street marketing, activation de marque, sensibilisation, collecte de données… Décrivez votre projet : nous revenons vers vous avec un devis.
              Aucun paiement à ce stade.
            </p>
            <Suspense fallback={<p className="px-3 text-muted">Chargement du formulaire…</p>}>
              <FreeQuoteForm />
            </Suspense>
          </div>
        </details>
      </Container>
    </main>
  );
}
