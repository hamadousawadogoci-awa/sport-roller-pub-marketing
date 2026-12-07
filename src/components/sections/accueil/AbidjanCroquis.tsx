// Décor de la tournée : skyline d'Abidjan « croquis » (traits néon fins, double trait, léger tremblé), dessiné en SVG
// pur : palmiers, tours de Cocody, pont à haubans sur la lagune, tours et cathédrale du Plateau. Silhouettes
// stylisées, pas un plan à l'échelle. Décoratif (aria-hidden). Placé à l'horizon de la route ; tournee-timeline le
// fait glisser très doucement au défilement (transform seulement).

type Block = { x: number; w: number; h: number; rows?: number; roof?: "flat" | "slant" | "crown" };

const BASE = 372;

const BLOCKS: readonly Block[] = [
  { x: 150, w: 56, h: 230, rows: 14, roof: "slant" }, // grande tour de Cocody
  { x: 214, w: 44, h: 150, rows: 9 },
  { x: 268, w: 62, h: 190, rows: 11, roof: "crown" },
  { x: 340, w: 50, h: 120, rows: 7 },
  { x: 396, w: 40, h: 165, rows: 9, roof: "slant" },
  { x: 950, w: 64, h: 250, rows: 15, roof: "crown" }, // tour du Plateau
  { x: 1256, w: 52, h: 215, rows: 12, roof: "slant" },
  { x: 1316, w: 46, h: 145, rows: 8 },
  { x: 1370, w: 58, h: 185, rows: 10, roof: "crown" },
  { x: 1436, w: 44, h: 120, rows: 6 },
];

function Tower({ x, w, h, rows = 0, roof = "flat" }: Block) {
  const top = BASE - h;
  const body =
    roof === "slant"
      ? `M${x} ${BASE}V${top + 14}L${x + w} ${top}V${BASE}`
      : roof === "crown"
        ? `M${x} ${BASE}V${top + 10}L${x + w * 0.2} ${top + 22}L${x + w * 0.35} ${top}L${x + w * 0.5} ${top + 22}L${x + w * 0.65} ${top}L${x + w * 0.8} ${top + 22}L${x + w} ${top + 10}V${BASE}`
        : `M${x} ${BASE}V${top}H${x + w}V${BASE}`;
  const ticks = Array.from({ length: rows }, (_, r) => {
    const y = top + 34 + r * ((h - 48) / Math.max(rows, 1));
    return `M${x + 8} ${y}H${x + w - 8}`;
  }).join("");
  return (
    <g>
      <path d={body} />
      {rows > 0 && <path d={ticks} strokeDasharray="7 6" opacity={0.55} />}
    </g>
  );
}

function Palm({ x, lean = 1 }: { x: number; lean?: number }) {
  const top = { x: x + 26 * lean, y: BASE - 150 };
  const frond = (dx: number, dy: number) => `M${top.x} ${top.y}q${dx * 0.5} ${dy - 22} ${dx} ${dy}`;
  return (
    <g>
      <path d={`M${x} ${BASE}q${12 * lean} -70 ${26 * lean} -150`} />
      <path d={`M${x + 7} ${BASE}q${12 * lean} -70 ${26 * lean} -150`} opacity={0.5} />
      <path d={[frond(-62, 26), frond(62, 26), frond(-46, 6), frond(46, 6), frond(-22, 38), frond(22, 38), frond(0, -30)].join("")} />
    </g>
  );
}

function Sketch() {
  return (
    <>
      {BLOCKS.map((block) => (
        <Tower key={block.x} {...block} />
      ))}

      {/* Pont à haubans : tablier, deux pylônes, câbles en éventail */}
      <path d="M470 338H910" />
      <path d="M470 348H910" opacity={0.5} />
      {[600, 780].map((px) => (
        <g key={px}>
          <path d={`M${px - 10} 348L${px} 168L${px + 10} 348`} />
          <path
            d={Array.from({ length: 6 }, (_, i) => `M${px} ${196 + i * 16}L${px - 44 - i * 18} 338M${px} ${196 + i * 16}L${px + 44 + i * 18} 338`).join("")}
            opacity={0.5}
          />
        </g>
      ))}
      <path d="M520 348V372M640 348V372M720 348V372M840 348V372M890 348V372" opacity={0.6} />

      {/* Pyramide (immeuble en gradins) */}
      <path d="M1034 372V330H1152V372M1048 330V300H1138V330M1062 300V272H1124V300M1076 272V248H1110V272" />
      <path d="M1034 345H1152M1048 316H1138M1062 286H1124" opacity={0.4} />

      {/* Cathédrale : fût élancé qui s'affine, croix au sommet, cannelures */}
      <path d="M1172 372L1180 140L1190 100V70M1176 70H1204M1190 52V88M1214 372L1204 140L1190 100" />
      <path d="M1188 372V130M1196 372V130" opacity={0.45} />
      <path d="M1160 372V340L1172 330M1226 372V340L1214 330" opacity={0.7} />

      <Palm x={40} lean={1} />
      <Palm x={1560} lean={-1} />

      {/* Ligne de terre et lagune */}
      <path d="M0 372H1600" />
      <path d="M0 384q40 -8 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0" opacity={0.6} />
      <path d="M40 396q40 -8 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0 80 0" opacity={0.35} />
    </>
  );
}

export default function AbidjanCroquis() {
  return (
    <div
      aria-hidden="true"
      data-anim="croquis"
      className="pointer-events-none absolute inset-x-[-35%] bottom-[52%] h-[21svh] opacity-50 will-change-transform [mask-image:linear-gradient(to_top,black_55%,transparent)] md:inset-x-[-5%] md:bottom-[54%] md:h-[36svh] md:[mask-image:linear-gradient(to_right,transparent_30%,black_52%)]"
    >
      <svg viewBox="0 0 1600 410" preserveAspectRatio="xMidYMax slice" className="h-full w-full" focusable="false">
        <defs>
          {/* Tremblé du crayon : léger déplacement du trait, calculé une seule fois (décor statique) */}
          <filter id="croquis-trait" x="-2%" y="-2%" width="104%" height="104%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" />
            <feDisplacementMap in="SourceGraphic" scale="3.5" />
          </filter>
        </defs>
        <g
          filter="url(#croquis-trait)"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-neon"
          strokeWidth={2}
        >
          <g transform="translate(2 -2)" opacity={0.35} strokeWidth={1.5} className="stroke-text">
            <Sketch />
          </g>
          <Sketch />
        </g>
      </svg>
    </div>
  );
}
