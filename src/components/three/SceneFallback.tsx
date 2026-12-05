// Repli SVG des scènes 3D, à la taille exacte du canvas (même boîte, donc CLS 0). Composant serveur.
// Affiché tant que la 3D n'est pas prête, et en permanence en niveau lite / static ou sans WebGL.
// Le calque « wheel-spin » est animé par la timeline de DepartScroll ; la scène 3D lit sa rotation.
const CENTER = 100;
const HOLE_RING = 40;

const holes = Array.from({ length: 6 }, (_, i) => {
  const angle = (i * Math.PI) / 3 - Math.PI / 2;
  return {
    cx: +(CENTER + HOLE_RING * Math.cos(angle)).toFixed(2),
    cy: +(CENTER + HOLE_RING * Math.sin(angle)).toFixed(2),
  };
});

function WheelSvg() {
  return (
    <div data-anim="wheel-spin" className="size-full">
      <svg viewBox="0 0 200 200" className="hero-wheel size-full" fill="none">
        {/* Bandage */}
        <circle cx="100" cy="100" r="96" className="fill-asphalt stroke-neon" strokeWidth="2.5" />
        <circle cx="100" cy="100" r="86" className="stroke-asphalt-edge" strokeWidth="9" strokeDasharray="5 7" />
        {/* Repère lumineux sur le bandage : rend la rotation visible */}
        <path d="M50.6 24.4A84 84 0 0 1 100 16" className="stroke-neon" strokeWidth="4" strokeLinecap="round" />
        <circle cx="100" cy="100" r="74" className="stroke-neon-mid" strokeWidth="1.5" />
        {/* Moyeu à six branches */}
        <circle cx="100" cy="100" r="70" className="fill-surface" />
        {holes.map((h) => (
          <circle key={`${h.cx}-${h.cy}`} cx={h.cx} cy={h.cy} r="14" className="fill-bg stroke-neon-mid" strokeWidth="1.5" />
        ))}
        {/* Roulement */}
        <circle cx="100" cy="100" r="19" className="fill-bg stroke-neon" strokeWidth="3" />
        <circle cx="100" cy="100" r="7" className="fill-neon" />
      </svg>
    </div>
  );
}

// Roller en tracé néon, vu de côté (mêmes proportions que RollerModel). Trois calques : « roller-parallax » et
// « roller-float » sont animés en niveau lite (parallaxe au défilement, flottement léger) ; « roller-driver » est un
// élément invisible dont la timeline fait varier `rotation` : la scène 3D lit cette valeur pour tourner (scène 7).
const ROLLER_WHEELS = [65, 142, 219, 296];

function RollerSvg() {
  return (
    <div data-anim="roller-parallax" className="size-full">
      <span data-anim="roller-driver" className="hidden" />
      <div data-anim="roller-float" className="size-full">
        <svg viewBox="0 0 400 300" className="size-full" fill="none" strokeLinejoin="round" strokeLinecap="round">
          {/* Halo au sol */}
          <ellipse cx="200" cy="268" rx="178" ry="14" className="fill-neon" opacity="0.14" />
          <ellipse cx="200" cy="268" rx="178" ry="14" className="stroke-neon-mid" strokeWidth="2" />
          {/* Platine */}
          <rect x="35" y="203" width="300" height="26" rx="6" className="fill-surface stroke-neon-mid" strokeWidth="2" />
          {/* Chaussure */}
          <path
            d="M25 203 L342 203 Q372 203 375 172 Q374 149 358 150 L301 132 Q252 120 240 100 L220 51 L85 44 Q54 56 51 111 Q25 140 25 203 Z"
            className="fill-asphalt stroke-neon"
            strokeWidth="3"
          />
          {/* Sangles */}
          <path d="M76 84 L222 76 M238 118 L316 138" className="stroke-neon" strokeWidth="7" />
          {/* Roues */}
          {ROLLER_WHEELS.map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="224" r="36" className="fill-asphalt stroke-neon" strokeWidth="3" />
              <circle cx={cx} cy="224" r="15" className="fill-surface stroke-neon-mid" strokeWidth="2" />
              <circle cx={cx} cy="224" r="4" className="fill-neon" />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

export default function SceneFallback({ variant }: { variant: "roue" | "roller" }) {
  switch (variant) {
    case "roue":
      return <WheelSvg />;
    case "roller":
      return <RollerSvg />;
  }
}
