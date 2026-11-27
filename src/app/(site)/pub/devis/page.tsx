// Demande de devis libre — sans prix ni paiement (règle métier n°3).
// `?service=<slug>` est lu côté client (FreeQuoteForm) : la page reste statique.
import type { Metadata } from "next";
import { Suspense } from "react";
import FreeQuoteForm from "@/components/booking/FreeQuoteForm";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import Button from "@/components/ui/Button";
import { entreprise, whatsappHref } from "@/content/contact";

export const metadata: Metadata = {
  title: "Demander un devis de publicité terrain à Abidjan",
  description:
    "Demandez un devis gratuit pour une campagne de flyers, de street marketing ou d'activation de marque à Abidjan et en Côte d'Ivoire. Sans paiement à ce stade.",
  alternates: { canonical: "/pub/devis" },
};

const steps = [
  { title: "Votre demande", text: "Vous décrivez votre projet : prestation, lieu, quantité, date souhaitée." },
  { title: "Notre réponse", text: "Nous étudions votre demande et revenons vers vous avec un devis." },
  { title: "Validation du prix", text: "Vous validez le prix proposé. Le paiement n'est possible qu'après cette validation." },
] as const;

export default function Page() {
  return (
    <main>
      <PageHero
        eyebrow="Devis"
        title="Demandez votre devis"
        lead="Chaque campagne est différente : le prix dépend de votre projet. Décrivez-le nous, nous étudions votre demande puis revenons vers vous avec un devis. Aucun paiement à ce stade."
        actions={[]}
      />
      <Container as="section" className="py-12">
        <ol aria-label="Comment ça se passe" className="mx-auto mb-10 grid max-w-4xl gap-4 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-white/10 bg-surface p-5">
              <span className="font-display text-3xl text-neon" aria-hidden="true">{i + 1}</span>
              <h2 className="mt-1 text-xl text-text">
                <span className="sr-only">Étape {i + 1} : </span>
                {s.title}
              </h2>
              <p className="mt-2 text-sm text-muted">{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="mx-auto max-w-2xl">
          <Suspense fallback={<p className="text-muted">Chargement du formulaire…</p>}>
            <FreeQuoteForm />
          </Suspense>

          <div className="mt-8 rounded-2xl border border-white/10 bg-surface p-5 text-center">
            <p className="text-text">Vous préférez nous écrire directement ?</p>
            <p className="mt-1 text-sm text-muted">WhatsApp reste possible au {entreprise.whatsapp.display}.</p>
            <Button href={whatsappHref("Bonjour, je souhaite un devis.")} target="_blank" rel="noopener noreferrer" variant="outline" size="lg" className="mt-4">
              Écrire sur WhatsApp
            </Button>
          </div>
        </div>
      </Container>
    </main>
  );
}
