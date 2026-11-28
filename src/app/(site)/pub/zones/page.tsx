// Zones d'intervention PUB — index des pages communes.
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import CommuneLinks from "@/components/sections/CommuneLinks";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "Zones d'intervention : Abidjan et Côte d'Ivoire",
  description:
    "SPORT ROLLER PUB MARKETING intervient dans toutes les communes d'Abidjan (Cocody, Plateau, Yopougon, Abobo, Marcory…) et dans les autres villes de Côte d'Ivoire.",
  alternates: { canonical: "/pub/zones" },
};

export default function Page() {
  return (
    <main>
      <PageHero
        eyebrow="Zones couvertes"
        title="Dans toutes les communes d'Abidjan et partout en Côte d'Ivoire"
        lead="Choisissez votre commune pour voir nos prestations et nos cours de roller près de chez vous."
        whatsappMessage="Bonjour, je souhaite une intervention dans ma zone."
      />
      <Container as="section" className="py-12">
        <RevealTitle as="h2" className="text-4xl text-text">Les communes</RevealTitle>
        <CommuneLinks className="mt-6" />
        <p className="mt-6 max-w-2xl text-sm text-muted">
          Riviera, Angré, Deux-Plateaux et Saint-Jean sont rattachés à la commune de Cocody.
        </p>
      </Container>
      <Container as="section" className="py-8">
        <RevealTitle as="h2" className="text-4xl text-text">Autres villes de Côte d&apos;Ivoire</RevealTitle>
        <p className="mt-3 max-w-2xl leading-relaxed text-muted">
          Nous intervenons aussi dans les autres villes et localités du pays. Les modalités et les frais de déplacement
          hors d&apos;Abidjan sont précisés dans le devis, selon la destination et le dispositif.
        </p>
      </Container>
    </main>
  );
}
