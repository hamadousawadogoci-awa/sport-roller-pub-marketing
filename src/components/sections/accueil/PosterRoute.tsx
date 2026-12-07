// Scène 2 du parcours : une route en perspective, des panneaux d'affichage de chaque côté. Chaque affiche est une
// commune ou une prestation. Décoratif (aria-hidden) : les vrais liens sont dans la liste sous la scène.
// Invisible tant que tournee-timeline ne l'a pas activé ; la caméra avance en translatant un seul plan en Z.
import Image from "next/image";
import { POSTERS } from "@/content/tournee-scene";
import "./tournee-route.css";

export default function PosterRoute() {
  return (
    <div
      aria-hidden="true"
      data-anim="route3d"
      className="route3d pointer-events-none invisible absolute inset-0 z-[5] overflow-clip opacity-0 short:hidden calm:hidden"
      style={{ "--count": POSTERS.length } as React.CSSProperties}
    >
      <div className="route3d__scene">
        <div data-anim="travel" className="route3d__travel">
          <div className="route3d__road" />
          {POSTERS.map((poster, index) => (
            <figure
              key={poster.id}
              className={`route3d__panel ${index % 2 === 0 ? "route3d__panel--left" : "route3d__panel--right"}`}
              style={{ "--i": index } as React.CSSProperties}
            >
              <div className="route3d__board">
                <Image
                  src={poster.src}
                  alt=""
                  width={480}
                  height={640}
                  sizes="(min-width: 768px) 240px, 150px"
                  loading="lazy"
                  data-poster=""
                  className="h-full w-full object-cover"
                />
                <figcaption className="route3d__caption">
                  <span className="route3d__kind">{poster.kind === "commune" ? "Commune" : "Prestation"}</span>
                  <span className="route3d__label">{poster.label}</span>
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
