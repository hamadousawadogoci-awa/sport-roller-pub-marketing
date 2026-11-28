// Carte d'une commune : photo si elle existe, sinon carte de remplacement (noir, lueur verte, roue de roller).
// `compact` : disposition horizontale sur téléphone (scène épinglée), pour laisser la place au plan.
import Image from "next/image";
import type { Commune } from "@/content/communes";
import { communeImage } from "@/content/villes-images";

function Wheel({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" className={className} fill="none" stroke="currentColor">
      <circle cx="24" cy="24" r="21" strokeWidth="4" />
      <circle cx="24" cy="24" r="6" strokeWidth="3" />
      <path d="M24 3v15M24 30v15M3 24h15M30 24h15M9 9l11 11M28 28l11 11M39 9 28 20M20 28 9 39" strokeWidth="2" />
    </svg>
  );
}

export default function CartePhotoCommune({ commune, compact = false }: { commune: Commune; compact?: boolean }) {
  const src = communeImage(commune.slug);
  const where = commune.slug === "plateau" ? "au Plateau" : `à ${commune.name}`;

  return (
    <article
      className={`flex h-full overflow-hidden rounded-2xl border border-neon/60 bg-surface shadow-neon ${
        compact ? "flex-row md:flex-col" : "flex-col"
      }`}
    >
      <div
        className={`relative shrink-0 overflow-hidden bg-bg ${
          compact ? "w-2/5 md:h-[clamp(6rem,24svh,15rem)] md:w-full" : "aspect-[4/3] w-full"
        }`}
      >
        {src ? (
          <Image
            src={src}
            alt=""
            fill
            sizes={compact ? "(min-width: 768px) 440px, 40vw" : "(min-width: 1024px) 240px, (min-width: 640px) 33vw, 50vw"}
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(70%_70%_at_50%_50%,var(--glow-neon-soft),transparent)]">
            <Wheel className="size-14 text-neon md:size-20" />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-3 py-2 md:px-4 md:py-3">
        <p className="font-display text-2xl leading-none tracking-wide text-neon md:text-3xl">{commune.name}</p>
        <p className="text-xs leading-snug text-text md:text-sm">Nos équipes en roller interviennent {where}.</p>
      </div>
    </article>
  );
}
