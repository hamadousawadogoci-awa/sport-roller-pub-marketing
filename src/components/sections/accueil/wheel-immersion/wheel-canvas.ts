// Dessin d'une image de la scène pour une progression de 0 à 1 :
// triangles dispersés → roue assemblée → allumage → rotation → passage par le moyeu.
import { buildWheel, HUB_HOLE } from "./wheel-geometry";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** 0 → 1 entre `from` et `to`, départ et arrivée en douceur */
export const phase = (p: number, from: number, to: number) => {
  const t = clamp((p - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function createWheelScene(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  const style = getComputedStyle(canvas);
  const neon = style.getPropertyValue("--color-neon").trim();
  const background = style.getPropertyValue("--color-bg").trim();
  const compact = window.innerWidth < 768;
  const facets = buildWheel(compact);

  return function draw(p: number, time: number) {
    if (!context) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (p >= 0.995) return;

    // Fond noir : s'installe au début, opaque avant que la vidéo n'arrive derrière
    context.globalAlpha = phase(p, 0, 0.16);
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const base = Math.min(width * 0.4, height * 0.3);
    // La caméra avance : grossissement exponentiel jusqu'à ce que le moyeu dépasse les coins
    const zoom = phase(p, 0.66, 0.99);
    const scale = base * Math.pow((Math.hypot(cx, cy) * 1.1) / (base * HUB_HOLE), zoom);
    const turn = phase(p, 0.5, 0.95) * 0.5;

    // Le centre du moyeu s'ouvre sur la section suivante
    const open = phase(p, 0.6, 0.7);
    if (open > 0) {
      context.globalCompositeOperation = "destination-out";
      context.globalAlpha = open;
      context.beginPath();
      context.arc(cx, cy, scale * HUB_HOLE, 0, Math.PI * 2);
      context.fill();
      context.globalCompositeOperation = "source-over";
    }

    context.fillStyle = neon;
    context.strokeStyle = neon;
    context.lineWidth = 1;
    context.lineJoin = "round";
    const fade = 1 - phase(p, 0.9, 0.99);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const dust = compact ? 7 : 11;

    for (const facet of facets) {
      const gather = phase(p, 0.08 + facet.delay, 0.4 + facet.delay);
      const light = phase(p, 0.34 + facet.radius * 0.14, 0.42 + facet.radius * 0.14);
      const [a, b, c] = facet.home;
      const mx = (a[0] + b[0] + c[0]) / 3;
      const my = (a[1] + b[1] + c[1]) / 3;
      // Dérive lente, qui s'éteint quand le triangle rejoint la roue
      const drift = (1 - gather) * 14;
      const fromX = cx + facet.scatter[0] * width + Math.sin(time * 0.00025 + facet.spin * 4) * drift;
      const fromY = cy + facet.scatter[1] * height + Math.cos(time * 0.0002 + facet.size * 5) * drift;
      const toX = cx + (mx * cos - my * sin) * scale;
      const toY = cy + (mx * sin + my * cos) * scale;
      const x = fromX + (toX - fromX) * gather;
      const y = fromY + (toY - fromY) * gather;
      const angle = (facet.spin + time * 0.00006 * facet.spin) * (1 - gather) + turn * gather;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);

      context.beginPath();
      facet.home.forEach((point, i) => {
        // Triangle fin et libre au départ, facette (légèrement réduite) à l'arrivée
        const looseA = facet.spin + (i * Math.PI * 2) / 3;
        const loose = dust * facet.size * (i === 0 ? 1.5 : 0.8);
        const dx = (point[0] - mx) * scale * 0.9;
        const dy = (point[1] - my) * scale * 0.9;
        const lx = Math.cos(looseA) * loose + (dx - Math.cos(looseA) * loose) * gather;
        const ly = Math.sin(looseA) * loose + (dy - Math.sin(looseA) * loose) * gather;
        const px = x + lx * ca - ly * sa;
        const py = y + lx * sa + ly * ca;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      });
      context.closePath();
      context.globalAlpha = (0.05 + light * (0.5 - facet.radius * 0.2)) * gather * fade * (1 - zoom * 0.75); // plus transparent de près
      context.fill();
      context.globalAlpha = (facet.alpha + (0.9 - facet.alpha) * gather) * fade;
      context.stroke();
    }
    context.globalAlpha = 1;
  };
}
