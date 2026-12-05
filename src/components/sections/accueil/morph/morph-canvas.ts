// Filaments lumineux entre deux sections : des brins de points passent d'une forme à une autre
// (roue, flyer, bande de piste) en s'étirant et en se divisant. Dessiné à la demande, selon le défilement.
export type MorphShape = "wheel" | "flyer" | "track";

const POINTS = 56;
type Point = [number, number];

/** Point d'un contour rectangulaire, u de 0 à 1 */
function rect(u: number, w: number, h: number): Point {
  const d = u * 4;
  if (d < 1) return [-w + 2 * w * d, -h];
  if (d < 2) return [w, -h + 2 * h * (d - 1)];
  if (d < 3) return [w - 2 * w * (d - 2), h];
  return [-w, h - 2 * h * (d - 3)];
}

/** Coordonnées en « demi-hauteurs » autour du centre */
function shapePoint(shape: MorphShape, strand: number, count: number, u: number): Point {
  const angle = u * Math.PI * 2;
  if (shape === "wheel") {
    if (strand < 2) {
      const r = strand === 0 ? 0.82 : 0.66;
      return [Math.cos(angle) * r, Math.sin(angle) * r];
    }
    const spoke = ((strand - 2) / (count - 2)) * Math.PI;
    const r = (u * 2 - 1) * 0.66;
    return [Math.cos(spoke) * r, Math.sin(spoke) * r];
  }
  if (shape === "flyer") {
    if (strand === 0) return rect(u, 0.56, 0.8);
    const y = -0.5 + ((strand - 1) / Math.max(count - 2, 1)) * 1;
    return [(u - 0.5) * (strand === 1 ? 0.8 : 0.66), y];
  }
  const lane = (strand / (count - 1) - 0.5) * 0.7;
  return [(u - 0.5) * 4.6, lane + Math.sin(angle * 0.8) * 0.32];
}

export function createMorph(canvas: HTMLCanvasElement, from: MorphShape, to: MorphShape) {
  const context = canvas.getContext("2d");
  const color = getComputedStyle(canvas).getPropertyValue("--color-neon").trim();

  return function draw(progress: number) {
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

    const strands = width < 640 ? 5 : 8;
    const t = Math.min(1, Math.max(0, (progress - 0.2) / 0.6));
    const mix = t * t * (3 - 2 * t);
    const stretch = Math.sin(Math.PI * mix);
    const scale = Math.min(height * 0.46, width * 0.42);

    context.strokeStyle = color;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (let s = 0; s < strands; s++) {
      context.beginPath();
      const offset = s - (strands - 1) / 2;
      for (let i = 0; i < POINTS; i++) {
        const u = i / (POINTS - 1);
        const a = shapePoint(from, s, strands, u);
        const b = shapePoint(to, s, strands, u);
        // À mi-chemin : le brin s'étire en largeur, s'écarte des autres et ondule
        const x = (a[0] + (b[0] - a[0]) * mix) * (1 + stretch * 0.6);
        const y = a[1] + (b[1] - a[1]) * mix + stretch * (offset * 0.1 + Math.sin(u * 7 + s + progress * 6) * 0.16);
        const px = width / 2 + x * scale;
        const py = height / 2 + y * scale;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      // Halo large puis filament net
      context.globalAlpha = 0.14;
      context.lineWidth = 7;
      context.stroke();
      context.globalAlpha = 0.85;
      context.lineWidth = 1.4;
      context.stroke();
    }
    context.globalAlpha = 1;
  };
}
