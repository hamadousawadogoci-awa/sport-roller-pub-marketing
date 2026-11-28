// Fiche prestation : détail + configurateur de devis (page régénérée : aucune lecture de session côté serveur).
// Nom, description courte, tarif, options et activation viennent de la base (administration) ; textes longs de src/content.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QuoteBriefForm from "@/components/booking/QuoteBriefForm";
import Container from "@/components/layout/Container";
import JsonLd from "@/components/layout/JsonLd";
import PageHero from "@/components/layout/PageHero";
import ServiceIcon from "@/components/sections/ServiceIcon";
import Button from "@/components/ui/Button";
import Photo from "@/components/ui/Photo";
import PriceTag from "@/components/ui/PriceTag";
import { whatsappHref } from "@/content/contact";
import { services } from "@/content/services";
import { servicesDetail } from "@/content/services-detail";
import { formatFCFA } from "@/lib/format";
import { getPublicServices } from "@/server/public-content";
import { siteUrl } from "@/lib/site-url";
import { RevealTitle } from "@/components/ui/Reveal";

type Params = { slug: string };

export const revalidate = 60;

export function generateStaticParams(): Params[] {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const service = (await getPublicServices()).find((s) => s.slug === slug);
  if (!service) return {};
  const detail = servicesDetail[slug];
  return {
    title: detail?.seoTitle ?? service.nom,
    description: detail?.seoDescription ?? service.court,
    alternates: { canonical: `/pub/services/${slug}` },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const publicServices = await getPublicServices();
  const service = publicServices.find((s) => s.slug === slug);
  if (!service) notFound();
  const detail = servicesDetail[slug];
  // Le formulaire de devis de la fiche n'accepte que les prestations connues de la validation (src/content).
  const hasForm = Boolean(detail) && services.some((s) => s.slug === slug);
  const devisHref = hasForm ? "#devis" : "/pub/devis";

  const message = `Bonjour, je souhaite un devis pour : ${service.nom}.`;
  const others = publicServices.filter((s) => s.slug !== slug);

  return (
    <main>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: service.nom,
          description: detail?.description ?? service.court,
          areaServed: { "@type": "Country", name: "Côte d'Ivoire" },
          provider: { "@id": `${siteUrl}/#entreprise` },
        }}
      />
      <PageHero
        eyebrow="Prestation"
        title={service.nom}
        lead={service.court}
        actions={[
          { href: devisHref, label: "Demander un devis" },
          { href: whatsappHref(message), label: "Écrire sur WhatsApp", external: true },
        ]}
      />

      <Container as="section" className="grid items-start gap-10 py-12 md:grid-cols-2">
        <div className="space-y-6">
          <div>
            <RevealTitle as="h2" className="text-3xl text-text">En détail</RevealTitle>
            <p className="mt-3 leading-relaxed text-muted">{detail?.description ?? service.court}</p>
          </div>
          {detail?.pour && (
            <div>
              <RevealTitle as="h2" className="text-3xl text-text">Pour qui</RevealTitle>
              <p className="mt-3 leading-relaxed text-muted">{detail.pour}</p>
            </div>
          )}
          {detail?.inclus && (
            <div>
              <RevealTitle as="h2" className="text-3xl text-text">Ce qui est inclus</RevealTitle>
              <p className="mt-3 leading-relaxed text-muted">{detail.inclus}</p>
            </div>
          )}
          <div className="rounded-2xl border border-white/10 bg-surface p-5">
            {service.basePrice === null ? (
              <>
                <RevealTitle as="h2" className="text-3xl text-text">Tarif : sur devis</RevealTitle>
                <p className="mt-2 text-muted">
                  {detail ? `Le prix varie selon ${detail.tarifSelon}. ` : ""}Aucun paiement avant validation du devis.
                </p>
              </>
            ) : (
              <>
                <RevealTitle as="h2" className="text-3xl text-text">{service.pricingMode === "FIXED" ? "Tarif" : "Prix de base"}</RevealTitle>
                <PriceTag amount={service.basePrice} className="mt-2" />
                <p className="mt-2 text-muted">Le prix de votre projet est confirmé par devis avant tout paiement.</p>
              </>
            )}
            {service.options.length > 0 && (
              <ul className="mt-3 divide-y divide-white/10 text-sm">
                {service.options.map((o) => (
                  <li key={o.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                    <span className="text-text">{o.label}</span>
                    {o.unitPrice !== null && (
                      <span className="text-muted">
                        {formatFCFA(o.unitPrice)}
                        {o.unit ? ` / ${o.unit}` : ""}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {detail?.delai && <p className="mt-2 text-sm text-muted">Délai de réservation : {detail.delai}</p>}
          </div>
        </div>

        <div>
          {service.photo ? (
            <Photo
              base={`/images/services/${service.photo.slug}`}
              alt={service.photo.alt}
              width={1080}
              height={810}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="aspect-[4/3] w-full rounded-2xl border border-white/10 object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl border border-white/10 bg-surface bg-[radial-gradient(closest-side,var(--glow-neon-soft),transparent)]"
            >
              <ServiceIcon slug={slug} className="size-24 text-neon" />
            </div>
          )}
          {services
            .find((s) => s.slug === slug)
            ?.galerie?.map((img) => (
              <figure key={img.slug} className="mt-4">
                <Photo
                  base={`/images/services/${img.slug}`}
                  alt={img.alt}
                  width={img.width}
                  height={img.height}
                  sizes="(min-width: 768px) 50vw, 100vw"
                  className="h-auto w-full rounded-2xl border border-white/10"
                />
                <figcaption className="mt-2 text-sm text-muted">{img.legende}</figcaption>
              </figure>
            ))}
        </div>
      </Container>

      <Container as="div" className="py-6">
        {hasForm ? (
          <QuoteBriefForm mode="service" serviceSlug={slug} className="mx-auto max-w-3xl" />
        ) : (
          <Button href="/pub/devis" size="lg">Demander un devis</Button>
        )}
      </Container>

      <Container as="section" className="py-8">
        <RevealTitle as="h2" className="text-3xl text-text">Nos autres prestations</RevealTitle>
        <ul className="mt-4 flex flex-wrap gap-2">
          {others.map((s) => (
            <li key={s.slug}>
              <Link
                href={`/pub/services/${s.slug}`}
                className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-surface px-4 text-sm font-semibold text-text transition-colors hover:border-neon hover:text-neon"
              >
                {s.nom}
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </main>
  );
}
