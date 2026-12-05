// Carte d'une commune dans la composition fixe de la scène 4 (mouvement réduit, écran bas, sans JavaScript).
import Image from "next/image";
import type { Commune } from "@/content/communes";
import { communePhoto, communePhotoAlt } from "@/content/communes-images";

export default function CartePhotoCommune({ commune }: { commune: Commune }) {
  const src = communePhoto(commune.slug);
  const where = commune.slug === "plateau" ? "au Plateau" : `à ${commune.name}`;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-neon/60 bg-surface shadow-neon">
      {src && (
        <Image
          src={src}
          alt={communePhotoAlt(commune.name)}
          width={480}
          height={640}
          sizes="(min-width: 1024px) 240px, (min-width: 640px) 33vw, 50vw"
          className="aspect-[3/4] w-full object-cover"
        />
      )}
      <div className="flex flex-1 flex-col justify-center gap-1 px-3 py-2 md:px-4 md:py-3">
        <p className="font-display text-2xl leading-none tracking-wide text-neon md:text-3xl">{commune.name}</p>
        <p className="text-xs leading-snug text-text md:text-sm">Nos équipes en roller interviennent {where}.</p>
      </div>
    </article>
  );
}
