// Rolleur de profil en SVG inline, tracé néon (décor, aria-hidden). Réutilisé par la scène 2 (La Glisse) et la scène 8 (L'Arrivée).
// Les 8 roues sont des groupes séparés `data-anim="wheel"` : l'animateur de la scène les fait tourner (rotation).
// Couleurs uniquement via la charte (classes Tailwind sur les variables CSS), jamais de valeur en dur.

const WHEEL_RADIUS = 9;
const WHEEL_SPACING = 18;

/** Un patin : chaussure, rail et 4 roues. Repère local de 72 × 48, roues tangentes au bas. */
function Skate() {
  return (
    <g>
      <path d="M4 2 L36 2 L38 14 L70 22 L70 28 L4 28 Z" className="fill-asphalt stroke-neon-mid" strokeWidth={2.5} strokeLinejoin="round" />
      <rect x="2" y="28" width="68" height="4" rx="2" className="fill-neon-mid" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${11 + i * WHEEL_SPACING} 39)`}>
          <g data-anim="wheel">
            <circle r={WHEEL_RADIUS} className="fill-asphalt stroke-neon" strokeWidth={2.2} />
            <path d="M-9 0H9M0 -9V9" className="stroke-neon-mid" strokeWidth={1.6} />
            <circle cx="5.2" cy="0" r="1.7" className="fill-neon stroke-none" />
          </g>
        </g>
      ))}
    </g>
  );
}

/** Membre épais avec contour néon : un trait néon large, puis un trait sombre plus fin par-dessus. */
function Limb({ d, width }: { d: string; width: number }) {
  return (
    <>
      <path d={d} className="stroke-neon-mid" strokeWidth={width + 4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} className="stroke-asphalt" strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

export default function RollerSkater({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 210"
      aria-hidden="true"
      focusable="false"
      className={`block h-auto w-full overflow-visible ${className}`.trim()}
    >
      {/* Bras arrière, jambe arrière et son patin (talon levé) */}
      <Limb d="M142 62 L116 80 L98 70" width={9} />
      <Limb d="M110 100 L84 130 L42 148" width={12} />
      <g transform="translate(22 152) rotate(18 36 24)">
        <Skate />
      </g>

      {/* Buste penché en avant */}
      <Limb d="M146 58 L114 96" width={20} />

      {/* Jambe avant et son patin posé */}
      <Limb d="M112 100 L136 134 L121 160" width={12} />
      <g transform="translate(96 160)">
        <Skate />
      </g>

      {/* Tête et casque */}
      <circle cx="162" cy="34" r="14" className="fill-asphalt stroke-neon-mid" strokeWidth={2.5} />
      <path d="M147 32 A15 15 0 0 1 177 30 L177 34 L147 36 Z" className="fill-neon-mid" />

      {/* Bras avant qui tend un flyer */}
      <Limb d="M150 60 L176 74 L198 66" width={9} />
      <rect x="196" y="48" width="22" height="30" rx="2" transform="rotate(14 207 63)" className="fill-text stroke-neon" strokeWidth={1.5} />
      <path d="M200 58 H214 M201 64 H213 M202 70 H210" transform="rotate(14 207 63)" className="stroke-neon-dim" strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}
