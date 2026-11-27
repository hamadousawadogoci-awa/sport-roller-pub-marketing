// Décor SVG de la scène 2 (aria-hidden) : skyline stylisée du Plateau et lampadaire néon.
// Rendu côté serveur, en SVG inline pour utiliser les variables de la charte (un SVG chargé comme image n'y a pas accès).

/** Générateur pseudo-aléatoire déterministe : même skyline à chaque rendu, sans mismatch d'hydratation. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const SKYLINE_WIDTH = 1800;
const SKYLINE_HEIGHT = 300;

function buildSkyline() {
  const random = seeded(2026);
  const buildings: Array<{ x: number; width: number; height: number; crown: "flat" | "step" | "antenna" }> = [];
  let x = -10;
  while (x < SKYLINE_WIDTH) {
    const width = 34 + Math.round(random() * 56);
    // Hauteurs variées avec quelques tours du Plateau nettement plus hautes
    const tall = random() > 0.8;
    const height = Math.round((tall ? 190 : 70) + random() * (tall ? 90 : 100));
    const roll = random();
    buildings.push({ x, width, height, crown: roll > 0.8 ? "antenna" : roll > 0.55 ? "step" : "flat" });
    x += width + Math.round(random() * 6);
  }
  return buildings;
}

const skyline = buildSkyline();

export function Skyline() {
  return (
    <svg
      viewBox={`0 0 ${SKYLINE_WIDTH} ${SKYLINE_HEIGHT}`}
      preserveAspectRatio="xMinYMax slice"
      aria-hidden="true"
      focusable="false"
      className="size-full"
    >
      <defs>
        {/* Fenêtres allumées : points néon éteints, répétés */}
        <pattern id="glisse-windows" width="14" height="18" patternUnits="userSpaceOnUse">
          <rect x="4" y="5" width="4" height="6" className="fill-neon-dim" opacity="0.55" />
        </pattern>
      </defs>
      {skyline.map((b, i) => {
        const top = SKYLINE_HEIGHT - b.height;
        return (
          <g key={i}>
            <rect x={b.x} y={top} width={b.width} height={b.height} className="fill-asphalt-edge" />
            <rect x={b.x + 2} y={top + 8} width={b.width - 4} height={b.height - 8} fill="url(#glisse-windows)" />
            {b.crown === "step" && (
              <rect x={b.x + b.width * 0.2} y={top - 14} width={b.width * 0.6} height={14} className="fill-asphalt-edge" />
            )}
            {b.crown === "antenna" && (
              <>
                <rect x={b.x + b.width / 2 - 1} y={top - 34} width={2} height={34} className="fill-asphalt-edge" />
                <circle cx={b.x + b.width / 2} cy={top - 36} r={2.5} className="fill-neon" />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Lampadaire néon posé sur le trottoir : mât, bras, tête lumineuse, halo et cône de lumière. */
export function StreetLamp({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div
      aria-hidden="true"
      className={`absolute bottom-[26%] aspect-[60/220] h-[36%] -translate-x-1/2 calm:hidden ${className}`.trim()}
      style={style}
    >
      {/* Halo autour de la tête, puis cône de lumière vers la chaussée */}
      <span className="absolute -top-[4%] left-full size-28 -translate-x-1/2 -translate-y-1/4 rounded-full bg-[radial-gradient(closest-side,var(--glow-neon),transparent)] opacity-70" />
      <span className="absolute left-[20%] top-[10%] h-[80%] w-[160%] bg-[linear-gradient(to_bottom,var(--glow-neon-soft),transparent)] [clip-path:polygon(40%_0,100%_0,150%_100%,0_100%)]" />
      <svg viewBox="0 0 60 220" focusable="false" className="relative size-full overflow-visible">
        <path d="M11 220 V34 Q11 14 32 14 H48" fill="none" className="stroke-neon-dim" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        <rect x="42" y="10" width="16" height="9" rx="3" className="fill-neon" />
      </svg>
    </div>
  );
}
