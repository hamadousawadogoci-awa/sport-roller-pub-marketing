// Liste des prestations pub
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import ServicesGrid from "@/components/sections/ServicesGrid";

export const metadata: Metadata = {
  title: "Nos prestations de publicité terrain à Abidjan",
  description:
    "Flyers, street marketing, activation de marque, animation commerciale, sensibilisation, parades avec camions, hôtesses événementielles et collecte de données en Côte d'Ivoire.",
  alternates: { canonical: "/pub/services" },
};

export const revalidate = 60;

export default function Page() {
  return (
    <main>
      <PageHero
        eyebrow="SPORT ROLLER PUB"
        title="Nos prestations de publicité terrain"
        lead="Rendez votre marque visible sur le terrain. Choisissez une prestation pour voir le détail et demander votre devis."
      />
      <Container as="section" className="py-12">
        <div data-no-reveal><ServicesGrid /></div>
      </Container>
    </main>
  );
}
