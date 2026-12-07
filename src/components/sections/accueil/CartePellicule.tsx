// Carte de la scène 4 (épinglée) : les 13 photos et légendes sont superposées, tournee-timeline les fait défiler
// comme une pellicule. Avant l'animation, seule la première commune est visible.
import Image from "next/image";
import { communePhoto, communePhotoAlt } from "@/content/communes-images";
import { stations } from "@/content/carte-abidjan";
import { TOURNEE_CLIPS } from "@/content/tournee-scene";

const SPEED_LINES = ["top-[18%] left-[8%] w-3/5", "top-[44%] left-[30%] w-2/3", "top-[63%] left-0 w-1/2", "top-[82%] left-[25%] w-3/5"];

export default function CartePellicule() {
  return (
    <article className="flex h-full overflow-hidden rounded-2xl border border-neon/60 bg-surface shadow-neon">
      <div className="relative w-2/5 shrink-0 overflow-hidden bg-bg md:w-[55%]">
        {stations.map(({ commune }, index) => {
          const src = communePhoto(commune.slug);
          return (
            <div
              key={commune.slug}
              data-anim="commune-photo"
              className={`absolute inset-0 ${index === 0 ? "" : "[transform:translateX(100%)]"}`}
            >
              {src && (
                <Image
                  src={src}
                  alt={communePhotoAlt(commune.name)}
                  width={480}
                  height={640}
                  sizes="(min-width: 768px) 250px, 40vw"
                  loading={index < 2 ? "eager" : "lazy"}
                  className="h-full w-full object-cover object-[center_30%]"
                />
              )}
              {/* Vidéo de la commune : sans source tant qu'elle n'est pas jouée, lancée à l'arrêt du défilement */}
              <video
                data-anim="commune-video"
                data-src={TOURNEE_CLIPS[index % TOURNEE_CLIPS.length]?.src}
                muted
                playsInline
                loop
                preload="none"
                tabIndex={-1}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300"
              />
            </div>
          );
        })}
        <div data-anim="speed-lines" className="pointer-events-none invisible absolute inset-0 opacity-0">
          {SPEED_LINES.map((position) => (
            <span
              key={position}
              className={`absolute h-0.5 rounded-full bg-linear-to-r from-neon to-transparent shadow-neon ${position}`}
            />
          ))}
        </div>
      </div>
      <div className="relative min-w-0 flex-1">
        {stations.map(({ commune }, index) => (
          <div
            key={commune.slug}
            data-anim="commune-caption"
            className={`absolute inset-0 flex flex-col justify-center gap-1 px-3 py-2 md:px-4 ${
              index === 0 ? "" : "invisible opacity-0"
            }`}
          >
            <p className="font-display text-2xl leading-none tracking-wide text-neon md:text-3xl">{commune.name}</p>
            <p className="text-xs leading-snug text-text md:text-sm">
              Nos équipes en roller interviennent {commune.slug === "plateau" ? "au Plateau" : `à ${commune.name}`}.
            </p>
          </div>
        ))}
      </div>
    </article>
  );
}
