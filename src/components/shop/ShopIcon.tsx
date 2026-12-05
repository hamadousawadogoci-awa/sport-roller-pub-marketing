// Icônes des articles sans photo : trait vert néon sur carte noire, dans le style de l'icône de la gourde.
// Décoratives (aria-hidden) : le nom de l'article est toujours écrit à côté. Choisie d'après le slug.
import type { ReactNode } from "react";
import { starterArticles, type IconKey } from "@/content/boutique-articles";

const roller = (
  <>
    <path d="M190 100h92v130l96 34q34 14 34 52v34H150V190q0-70 40-90z" fill="#111" />
    <path d="M190 150h92M190 190h92M150 350v24h262v-24" />
    {[180, 247, 314, 381].map((x) => (
      <circle key={x} cx={x} cy="404" r="28" />
    ))}
  </>
);

const helmet = (
  <>
    <path d="M96 300q0-170 160-170t160 150v30q-40 14-110 14H96z" fill="#111" />
    <path d="M150 324q30 80 90 62t66-62M190 172q-30 30-36 76M262 160q-10 36-8 80M334 174q22 30 24 72" />
  </>
);

const protection = (
  <>
    {/* genouillère, coudière, protège-poignet */}
    <path d="M70 96h130q22 80 0 170H70q-22-90 0-170z" fill="#111" />
    <ellipse cx="135" cy="181" rx="42" ry="52" />
    <path d="M312 96h130q22 70 0 150H312q-22-80 0-150z" fill="#111" />
    <ellipse cx="377" cy="171" rx="40" ry="44" />
    <path d="M196 440V320q0-24 24-24h12v-30q0-20 20-20t20 20v30h24q24 0 24 24v120z" fill="#111" />
    <path d="M196 350h124M196 400h124" />
  </>
);

const skateboard = (
  <>
    <path d="M60 220q26 46 80 46h232q54 0 80-46" />
    <path d="M150 266v34M362 266v34M120 300h60M332 300h60" />
    {[128, 172, 340, 384].map((x) => (
      <circle key={x} cx={x} cy="328" r="22" fill="#111" />
    ))}
  </>
);

const scooter = (
  <>
    <path d="M150 350h190l26-40M366 310L318 100M286 108l66-14" />
    <circle cx="120" cy="370" r="42" fill="#111" />
    <circle cx="386" cy="370" r="42" fill="#111" />
  </>
);

const pack = (
  <>
    <g transform="translate(-8 118) scale(.68)">{roller}</g>
    <g transform="translate(214 48) scale(.55)">{helmet}</g>
  </>
);

const box = <path d="M256 100l140 70v170l-140 72-140-72V170zM116 170l140 72 140-72M256 242v170M186 135l140 72v60" />;

const icons: Record<IconKey, { shape: ReactNode; tag?: "Enfant" | "Adulte" }> = {
  rollerKid: { shape: roller, tag: "Enfant" },
  rollerAdult: { shape: roller, tag: "Adulte" },
  protectionKid: { shape: protection, tag: "Enfant" },
  protectionAdult: { shape: protection, tag: "Adulte" },
  helmet: { shape: helmet },
  skateboard: { shape: skateboard },
  scooter: { shape: scooter },
  packKid: { shape: pack, tag: "Enfant" },
  packAdult: { shape: pack, tag: "Adulte" },
  default: { shape: box },
};

export default function ShopIcon({ slug, className = "" }: { slug: string; className?: string }) {
  const { shape, tag } = icons[starterArticles.find((a) => a.slug === slug)?.icon ?? (slug.startsWith("casque") ? "helmet" : "default")];
  // Version enfant : dessin plus petit.
  const scale = tag === "Enfant" ? 0.72 : tag === "Adulte" ? 0.92 : 1;
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" focusable="false" className={`bg-[#050505] ${className}`}>
      <circle cx="256" cy="270" r="220" fill="#39FF14" fillOpacity=".05" />
      <circle cx="256" cy="270" r="150" fill="#39FF14" fillOpacity=".05" />
      <g
        transform={`translate(256 ${tag ? 236 : 256}) scale(${scale}) translate(-256 -256)`}
        fill="none"
        stroke="#39FF14"
        strokeWidth={10 / scale}
        strokeLinejoin="round"
        strokeLinecap="round"
        style={{ filter: "drop-shadow(0 0 4px rgb(57 255 20 / .6))" }}
      >
        {shape}
      </g>
      {tag ? (
        <>
          <rect x="166" y="434" width="180" height="56" rx="28" fill="#39FF14" />
          <text x="256" y="473" textAnchor="middle" fontSize="34" fontWeight="700" fill="#050505">
            {tag}
          </text>
        </>
      ) : null}
    </svg>
  );
}
