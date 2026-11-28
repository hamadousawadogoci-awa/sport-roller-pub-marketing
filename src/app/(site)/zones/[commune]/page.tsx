// Page d'une commune : texte propre (src/content/communes-textes.ts), services, cours, devis et WhatsApp.
// Une commune sans texte rédigé et validé répond 404 (pas de contenu dupliqué).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/layout/Container";
import JsonLd from "@/components/layout/JsonLd";
import PageHero from "@/components/layout/PageHero";
import ServiceIcon from "@/components/sections/ServiceIcon";
import Button from "@/components/ui/Button";
import { getCommune } from "@/content/communes";
import { communesTextes, getCommuneTexte } from "@/content/communes-textes";
import { whatsappHref } from "@/content/contact";
import { getPublicServices } from "@/server/public-content";
import { siteUrl } from "@/lib/site-url";
import { RevealTitle } from "@/components/ui/Reveal";

type Params = { commune: string };

// Une prestation désactivée dans l'administration disparaît aussi des pages communes.
export const revalidate = 60;

export function generateStaticParams(): Params[] {
  return communesTextes.map((t) => ({ commune: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { commune } = await params;
  const texte = getCommuneTexte(commune);
  if (!texte) return {};
  return {
    title: texte.metaTitle,
    description: texte.metaDescription,
    alternates: { canonical: `/zones/${commune}` },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { commune: slug } = await params;
  const commune = getCommune(slug);
  const texte = getCommuneTexte(slug);
  if (!commune || !texte) notFound();

  const message = `Bonjour, je souhaite un devis pour une intervention à ${commune.name}.`;
  const services = await getPublicServices();
  const featured = texte.services
    .map((s) => services.find((x) => x.slug === s))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <main>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: `Publicité terrain et cours de roller à ${commune.name}`,
          provider: { "@id": `${siteUrl}/#entreprise` },
          areaServed: { "@type": "City", name: commune.name },
        }}
      />
      <PageHero
        eyebrow={`${commune.name} · Abidjan`}
        title={texte.h1}
        lead={texte.accroche}
        actions={[
          { href: "/pub/devis", label: "Demander un devis" },
          { href: whatsappHref(message), label: "Écrire sur WhatsApp", external: true },
        ]}
      />

      <Container as="section" className="py-12">
        <p className="max-w-3xl text-lg leading-relaxed text-muted">{texte.intro}</p>
        {commune.quartiers && (
          <p className="mt-4 max-w-3xl text-muted">
            Quartiers couverts :{" "}
            <strong className="text-text">{commune.quartiers.join(", ")}</strong>.
          </p>
        )}
      </Container>

      <Container as="section" className="py-8">
        <RevealTitle as="h2" className="text-4xl text-text">Nos prestations à {commune.name}</RevealTitle>
        <p className="mt-3 max-w-3xl leading-relaxed text-muted">{texte.servicesTexte}</p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((s) => (
            <li key={s.slug}>
              <Link
                href={`/pub/services/${s.slug}`}

                className="flex h-full min-h-20 items-center gap-3 rounded-2xl border border-white/10 bg-surface p-4 transition-colors hover:border-neon"
              >
                <ServiceIcon slug={s.slug} className="size-8 shrink-0 text-neon" />
                <span className="font-semibold text-text">{s.nom}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>

      <Container as="section" className="py-12">
        <RevealTitle as="h2" className="text-4xl text-text">Cours de roller à {commune.name}</RevealTitle>
        <p className="mt-3 max-w-3xl leading-relaxed text-muted">{texte.coursTexte}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button href="/roller/cours" variant="outline">Voir les formules et tarifs</Button>
          <Button href="/roller/reservation" variant="ghost">Réserver un cours</Button>
        </div>
      </Container>

      <Container as="section" className="py-8">
        <div className="rounded-2xl border border-neon/40 bg-surface p-6 sm:p-10">
          <RevealTitle as="h2" className="text-3xl text-text sm:text-4xl">Un projet à {commune.name} ?</RevealTitle>
          <p className="mt-2 text-muted">Réponse rapide sur WhatsApp. Disponibles toute l&apos;année.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href="/pub/devis" size="lg">Demander un devis</Button>
            <Button href={whatsappHref(message)} variant="outline" size="lg" target="_blank" rel="noopener noreferrer">
              Écrire sur WhatsApp
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted">
            <Link href="/pub/zones" className="text-neon underline underline-offset-4">Toutes nos zones d&apos;intervention</Link>
          </p>
        </div>
      </Container>
    </main>
  );
}
