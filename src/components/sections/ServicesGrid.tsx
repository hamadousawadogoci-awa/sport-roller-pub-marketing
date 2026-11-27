// Grille SSR des prestations pub (accueil scène 3 et /pub). Liste de vrais liens `/pub/services/[slug]` :
// lisible sans JavaScript. Mobile : cartes sans photo (pictogramme), 2 colonnes. Ordinateur : vignette + phrase courte.
// Les marqueurs data-anim servent à la scène 3 (FlyerRain), qui peut masquer les cartes puis les révéler.
import Link from "next/link";
import ServiceIcon from "./ServiceIcon";
import type { ServicePhoto } from "@/content/services";
import { getPublicServices } from "@/server/public-content";

function CardPhoto({ photo }: { photo: ServicePhoto }) {
  const base = `/images/services/${photo.slug}-640`;
  return (
    <picture>
      <source type="image/avif" srcSet={`${base}.avif`} />
      <source type="image/webp" srcSet={`${base}.webp`} />
      {/* variante -640 déjà optimisée : servie telle quelle. Masquée sur mobile : jamais téléchargée (lazy + display:none) */}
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

export default async function ServicesGrid({ className = "" }: { className?: string }) {
  const services = await getPublicServices();
  if (services.length === 0) {
    return <p className={`text-muted ${className}`.trim()}>Nos prestations sont en cours de mise à jour. Écrivez-nous pour votre projet.</p>;
  }
  return (
    <ul className={`grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4 ${className}`.trim()}>
      {services.map((service) => (
        <li key={service.slug} data-anim="card" className="list-none">
          <Link
            href={`/pub/services/${service.slug}`}

            className="group flex h-full min-h-[6.75rem] flex-col overflow-hidden rounded-lg border border-asphalt-edge bg-surface transition-colors hover:border-neon-mid focus-visible:border-neon"
          >
            <div className="relative hidden h-[10svh] min-h-16 max-h-44 overflow-hidden bg-asphalt md:block [@media(max-height:760px)]:md:hidden">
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
              <div aria-hidden="true" className="flex items-center justify-between md:hidden">
                <ServiceIcon slug={service.slug} className="size-7 text-neon" />
                <span className="text-xs font-semibold uppercase tracking-wider text-neon">Voir →</span>
              </div>
              <h3 className="text-[1.1875rem] leading-[1.05] text-text md:text-2xl">{service.nom}</h3>
              <p className="sr-only text-sm leading-relaxed text-muted md:not-sr-only">{service.court}</p>
              <span
                aria-hidden="true"
                className="mt-auto hidden pt-1 text-sm font-semibold text-neon md:block md:group-hover:underline"
              >
                Voir la prestation →
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
