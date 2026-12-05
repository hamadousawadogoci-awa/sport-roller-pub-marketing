// Univers ROLLER TRAINING & SHOP — textes : docs/contenue/infos-entreprise.md §4-5.
import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import Button from "@/components/ui/Button";
import Photo from "@/components/ui/Photo";
import PriceTag from "@/components/ui/PriceTag";
import { ageMinimumCours, lieuxCoursCollectifs } from "@/content/cours";
import { getPublicCourses } from "@/server/public-content";
import { whatsappHref } from "@/content/contact";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "Cours de roller à Abidjan : domicile, individuel et groupe",
  description:
    "Cours de roller à Abidjan pour enfants et adultes dès 3 ans : à domicile, coaching individuel et cours en groupe à Cocody, Bingerville, Port-Bouët, Marcory, Koumassi et Yopougon.",
  alternates: { canonical: "/roller" },
};

const PHOTO_ALT = "Enfant équipé de rollers, casque et protections, pendant un cours de roller à Abidjan";

export const revalidate = 60;

export default async function Page() {
  const cours = await getPublicCourses();
  return (
    <main data-theme="mint">
      <PageHero
        eyebrow="ROLLER TRAINING & SHOP"
        title="Apprenez le roller, à votre rythme"
        lead={`Cours à domicile, coaching individuel ou cours en groupe, à partir de ${ageMinimumCours} ans, avec un réseau de plus de 50 coachs à Abidjan.`}
        actions={[
          { href: "/roller/reservation", label: "Réserver un cours" },
          { href: whatsappHref("Bonjour, je souhaite des informations sur les cours de roller."), label: "Écrire sur WhatsApp", external: true },
        ]}
      />

      <Container as="section" className="py-12">
        <RevealTitle as="h2" className="text-4xl text-text">Nos formules</RevealTitle>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cours.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/roller/cours#${c.slug}`}
                className="flex h-full flex-col rounded-2xl border border-white/10 bg-surface p-5 transition-colors hover:border-neon"
              >
                <h3 className="text-2xl text-text">{c.nom}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{c.description}</p>
                <PriceTag amount={c.prixFCFA} unit={c.unite} className="mt-3" />
                <span className="mt-auto pt-4 text-sm font-semibold text-neon">Voir le détail →</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>

      <Container as="section" className="py-8">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Les cours en images">
          {[1, 2, 3, 4].map((n) => (
            <li key={n}>
              <Photo
                base={`/images/cours/enfant-roller-0${n}`}
                alt={PHOTO_ALT}
                size={640}
                width={640}
                height={800}
                className="aspect-[4/5] w-full rounded-2xl border border-white/10 object-cover"
              />
            </li>
          ))}
        </ul>
      </Container>

      <Container as="section" className="py-12">
        <RevealTitle as="h2" className="text-4xl text-text">Où ont lieu les cours en groupe ?</RevealTitle>
        <ul className="mt-6 flex flex-wrap gap-2">
          {lieuxCoursCollectifs.map((l) => (
            <li key={l.slug}>
              <Link
                href={`/zones/${l.slug}`}

                className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-surface px-4 text-sm font-semibold text-text transition-colors hover:border-neon hover:text-neon"
              >
                {l.nom}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-2xl text-sm text-muted">
          Les cours à domicile ont lieu dans les différentes communes d&apos;Abidjan, selon la disponibilité du coach.
        </p>
      </Container>

      <Container as="section" className="py-8">
        <div className="rounded-2xl border border-neon/40 bg-surface p-6 sm:p-10">
          <RevealTitle as="h2" className="text-3xl text-text sm:text-4xl">Du matériel pour rouler</RevealTitle>
          <p className="mt-2 text-muted">Rollers, protections, casques, roues et pièces : retrouvez notre boutique.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href="/boutique" variant="outline" size="lg">Voir la boutique</Button>
            <Button href="/roller/actualites" variant="ghost" size="lg">Actualités roller</Button>
          </div>
        </div>
      </Container>
    </main>
  );
}
