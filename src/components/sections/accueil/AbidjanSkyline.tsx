// Décor de la tournée : skyline photoréaliste d'Abidjan de nuit (Plateau, pyramide, cathédrale Saint-Paul, pont à
// haubans, lagune), image générée puis optimisée (public/media/decor/). Placée DERRIÈRE la scène des panneaux
// (premier enfant de PosterRoute) : elle n'en masque jamais un, elle occupe seulement l'espace vide autour.
// Le haut de l'image est noir : fondu avec le fond de la scène. tournee-timeline la fait glisser très doucement
// au défilement (transform seulement). Décoratif (aria-hidden).
import Image from "next/image";

export default function AbidjanSkyline() {
  return (
    <div
      aria-hidden="true"
      data-anim="skyline"
      className="pointer-events-none absolute inset-x-[-35%] bottom-[48%] h-[26svh] opacity-80 will-change-transform [mask-image:linear-gradient(to_top,black_60%,transparent)] md:inset-x-[-5%] md:bottom-[50%] md:h-[44svh] md:[mask-image:linear-gradient(to_right,transparent_30%,black_52%),linear-gradient(to_top,black_60%,transparent)] md:[mask-composite:intersect]"
    >
      <Image
        src="/media/decor/abidjan-nuit-1344.webp"
        alt=""
        width={1344}
        height={576}
        sizes="(min-width: 768px) 100vw, 170vw"
        loading="lazy"
        className="h-full w-full object-cover object-bottom"
      />
    </div>
  );
}
