// Chemin immersif de la tournée : une route de nuit en perspective, un panneau d'affichage par commune, de chaque
// côté à tour de rôle (de Songon à Port-Bouët). Décoratif (aria-hidden) : les vrais liens sont dans la liste sous la scène.
// Caméra = un seul plan (« travel ») translaté en Z par tournee-timeline. Sans JavaScript : la route reste affichée.
import Image from "next/image";
import AbidjanSkyline from "./AbidjanSkyline";
import { TOURNEE_PANNEAUX } from "@/content/tournee-scene";
import "./tournee-route.css";

export default function PosterRoute() {
  return (
    <div
      aria-hidden="true"
      data-anim="route3d"
      className="route3d pointer-events-none absolute inset-0 z-[5] overflow-clip short:hidden calm:hidden"
      style={{ "--count": TOURNEE_PANNEAUX.length } as React.CSSProperties}
    >
      {/* Décor géométrique d'Abidjan : DERRIÈRE la scène, il ne recouvre jamais un panneau */}
      <AbidjanSkyline />
      <div className="route3d__scene">
        <div data-anim="travel" className="route3d__travel">
          <div className="route3d__road" />
          {TOURNEE_PANNEAUX.map((panneau, index) => (
            <figure
              key={panneau.slug}
              data-anim="panel"
              className={`route3d__panel ${index % 2 === 0 ? "route3d__panel--left" : "route3d__panel--right"}`}
              style={{ "--i": index } as React.CSSProperties}
            >
              <div className="route3d__board">
                {panneau.photo && (
                  <Image
                    src={panneau.photo}
                    alt=""
                    width={480}
                    height={640}
                    sizes="(min-width: 768px) 380px, 190px"
                    loading={index < 3 ? "eager" : "lazy"}
                    data-poster=""
                    className="h-full w-full object-cover"
                  />
                )}
                {/* Vidéo de la commune : sans source tant qu'elle n'est pas jouée, lancée à l'arrêt du défilement */}
                <video
                  data-anim="commune-video"
                  data-src={panneau.clip}
                  muted
                  playsInline
                  loop
                  preload="none"
                  tabIndex={-1}
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300"
                />
                <figcaption className="route3d__caption">
                  <span className="route3d__kind">Commune</span>
                  <span className="route3d__label">{panneau.name}</span>
                </figcaption>
              </div>
              <span className="route3d__post" />
            </figure>
          ))}
        </div>
      </div>
      <div className="route3d__fog" />
    </div>
  );
}
