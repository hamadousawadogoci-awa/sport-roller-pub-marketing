// Univers SPORT ROLLER PUB — textes : docs/contenue/infos-entreprise.md §2-3.
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import CommuneLinks from "@/components/sections/CommuneLinks";
import ServicesGrid from "@/components/sections/ServicesGrid";
import Button from "@/components/ui/Button";
import { whatsappHref } from "@/content/contact";
import { getPublicServices } from "@/server/public-content";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "Publicité terrain, flyers et street marketing à Abidjan",
  description:
    "Distribution de flyers, street marketing, activation de marque, parades avec camions, hôtesses et collecte de données à Abidjan et en Côte d'Ivoire. Devis sur mesure.",
  alternates: { canonical: "/pub" },
};

const etapes = [
  ["Vous décrivez votre besoin", "Zone, période, volume, objectif : un message WhatsApp ou le formulaire de devis suffit."],
  ["Nous vous répondons avec un devis", "Le prix est étudié selon votre projet. Aucun paiement avant validation du devis."],
  ["Nos agents passent à l'action", "Équipes mobilisées et campagne menée selon le brief validé, avec un compte rendu convenu ensemble."],
] as const;

export const revalidate = 60;

export default async function Page() {
  const allOnQuote = (await getPublicServices()).every((s) => s.pricingMode === "QUOTE_ONLY");
  return (
    <main>
      <PageHero
        eyebrow="SPORT ROLLER PUB"
        title="Votre marque visible dans la rue, partout à Abidjan"
        lead="Publicité terrain, street marketing, distribution de flyers et activation de marque : des équipes d'agents, souvent en rollers, au contact direct de votre public."
        whatsappMessage="Bonjour, je souhaite un devis pour une campagne de publicité terrain."
      />

      <Container as="section" className="py-12" >
        <RevealTitle as="h2" className="text-4xl text-text">Nos prestations</RevealTitle>
        <p className="mt-3 max-w-2xl text-muted">
          Chaque campagne est organisée selon vos objectifs.{" "}
          {allOnQuote ? "Toutes nos prestations se font sur devis." : "Le tarif de chaque prestation est indiqué sur sa fiche."}
        </p>
        <div data-no-reveal className="mt-8"><ServicesGrid /></div>
        <div className="mt-6">
          <Button href="/pub/services" variant="outline">Voir toutes les prestations</Button>
        </div>
      </Container>

      <Container as="section" className="py-8">
        <RevealTitle as="h2" className="text-4xl text-text">Comment ça marche</RevealTitle>
        <ol className="mt-6 grid gap-3 md:grid-cols-3">
          {etapes.map(([titre, texte], i) => (
            <li key={titre} className="rounded-2xl border border-white/10 bg-surface p-5">
              <span aria-hidden className="font-[family-name:var(--font-display)] text-4xl text-neon">{i + 1}</span>
              <h3 className="mt-1 text-2xl text-text">{titre}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{texte}</p>
            </li>
          ))}
        </ol>
      </Container>

      <Container as="section" className="py-12">
        <RevealTitle as="h2" className="text-4xl text-text">Nous intervenons à…</RevealTitle>
        <p className="mt-3 max-w-2xl text-muted">
          Dans toutes les communes d&apos;Abidjan et dans les autres villes de Côte d&apos;Ivoire.
        </p>
        <CommuneLinks className="mt-6" />
      </Container>

      <Container as="section" className="py-8">
        <div className="rounded-2xl border border-neon/40 bg-surface p-6 sm:p-10">
          <RevealTitle as="h2" className="text-3xl text-text sm:text-4xl">Parlons de votre campagne</RevealTitle>
          <p className="mt-2 text-muted">Réponse rapide sur WhatsApp. Disponibles toute l&apos;année.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href="/pub/devis" size="lg">Demander un devis</Button>
            <Button href={whatsappHref("Bonjour, je souhaite un devis pour une campagne de publicité terrain.")} variant="outline" size="lg" target="_blank" rel="noopener noreferrer">
              Écrire sur WhatsApp
            </Button>
          </div>
        </div>
      </Container>
    </main>
  );
}
