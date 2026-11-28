// Prestations pub (accueil scène 3, /pub, /pub/services) : wrapper serveur. Il lit les prestations (getPublicServices)
// et les passe au carrousel 3D (ServicesCarousel, client). La grille ci-dessous est le repli statique : vrais liens
// `/pub/services/[slug]` AVEC photos, rendue côté serveur. Elle s'affiche seule en mouvement réduit, sans JavaScript,
// en niveau « static » ou s'il y a moins de 4 prestations ; sinon le carrousel la remplace (voir ServicesCarousel).
import Link from "next/link";
import ServiceIcon from "./ServiceIcon";
import ServicesCarousel from "./ServicesCarousel";
import type { ServicePhoto } from "@/content/services";
import { getPublicServices, type PublicService } from "@/server/public-content";

function CardPhoto({ photo }: { photo: ServicePhoto }) {
  const base = `/images/services/${photo.slug}-640`;
  return (
    <picture>
      <source type="image/avif" srcSet={`${base}.avif`} />
      <source type="image/webp" srcSet={`${base}.webp`} />
      {/* variante -640 déjà optimisée, servie telle quelle ; chargement différé */}
      <img
        src={`${base}.webp`}
        alt={photo.alt}
        width={640}
        height={640}
        loading="lazy"
        decoding="async"
        className="size-full object-cover"
      />
    </picture>
  );
}

function StaticGrid({ services }: { services: PublicService[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
      {services.map((service) => (
        <li key={service.slug} className="list-none">
          <Link
            href={`/pub/services/${service.slug}`}
            className="group flex h-full flex-col overflow-hidden rounded-lg border border-asphalt-edge bg-surface transition-colors hover:border-neon-mid focus-visible:border-neon"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-asphalt">
              {service.photo ? (
                <>
                  <CardPhoto photo={service.photo} />
                  <div aria-hidden="true" className="absolute inset-0 bg-asphalt/20 shadow-[inset_0_0_24px_var(--glow-neon-soft)]" />
                </>
              ) : (
                <div
                  aria-hidden="true"
                  className="flex size-full items-center justify-center bg-[radial-gradient(closest-side,var(--glow-neon-soft),transparent)]"
                >
                  <ServiceIcon slug={service.slug} className="size-12 text-neon" />
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-3 md:p-4">
              <h3 className="text-[1.1875rem] leading-[1.05] text-text md:text-2xl">{service.nom}</h3>
              <p className="sr-only text-sm leading-relaxed text-muted md:not-sr-only">{service.court}</p>
              <span aria-hidden="true" className="mt-auto pt-1 text-sm font-semibold text-neon md:group-hover:underline">
                Voir<span className="max-md:sr-only"> la prestation</span> →
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function ServicesGrid({ className = "" }: { className?: string }) {
  const services = await getPublicServices();
  if (services.length === 0) {
    return <p className={`text-muted ${className}`.trim()}>Nos prestations sont en cours de mise à jour. Écrivez-nous pour votre projet.</p>;
  }
  return (
    <ServicesCarousel
      className={className}
      services={services.map(({ slug, nom, court, photo }) => ({ slug, nom, court, photo }))}
    >
      <StaticGrid services={services} />
    </ServicesCarousel>
  );
}
