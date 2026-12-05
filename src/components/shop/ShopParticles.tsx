"use client";
// Bandeau décoratif de la boutique : des points verts forment un roller, se dispersent, puis forment
// un casque, un skateboard et une trottinette. Canvas 2D, sans bibliothèque.
// Animé au niveau « full » seulement (sinon un roller fixe) ; arrêté hors écran, onglet caché ou en pause (WCAG 2.2.2).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getDeviceTier, SERVER_TIER, subscribeTier } from "@/lib/device-tier";

// Dessins au trait dans un repère 512 × 512 (mêmes silhouettes que ShopIcon).
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const SHAPES = [
  // roller
  "M190 100h92v130l96 34q34 14 34 52v34H150V190q0-70 40-90zM190 150h92M190 190h92M150 350v24h262v-24" +
    [180, 247, 314, 381].map((x) => circle(x, 404, 28)).join(""),
  // casque
  "M96 300q0-170 160-170t160 150v30q-40 14-110 14H96zM150 324q30 80 90 62t66-62M190 172q-30 30-36 76M262 160q-10 36-8 80M334 174q22 30 24 72",
  // skateboard
  "M60 220q26 46 80 46h232q54 0 80-46M150 266v34M362 266v34M120 300h60M332 300h60" +
    [128, 172, 340, 384].map((x) => circle(x, 328, 22)).join(""),
  // trottinette
  "M150 350h190l26-40M366 310L318 100M286 108l66-14" + circle(120, 370, 42) + circle(386, 370, 42),
];

const HOLD = 1800;
const MORPH = 1400;

type Point = [number, number];

/** `count` points répartis sur le trait d'un dessin (lu sur un canvas hors écran). */
function samplePoints(d: string, count: number): Point[] {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return [];
  g.lineWidth = 14;
  g.lineCap = g.lineJoin = "round";
  g.stroke(new Path2D(d));
  const alpha = g.getImageData(0, 0, 512, 512).data;
  const hits: Point[] = [];
  for (let y = 0; y < 512; y += 3) for (let x = 0; x < 512; x += 3) if (alpha[(y * 512 + x) * 4 + 3]! > 128) hits.push([x, y]);
  return Array.from({ length: count }, (_, i) => hits[Math.floor((i * hits.length) / count)]!);
}

export default function ShopParticles() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const tier = useSyncExternalStore(subscribeTier, getDeviceTier, () => SERVER_TIER);
  const animated = tier === "full";

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const count = window.innerWidth < 640 ? 550 : 900;
    const shapes = SHAPES.map((d) => samplePoints(d, count));
    // Mélange fixe : chaque point voyage d'un bout à l'autre du dessin suivant.
    const order = shapes[0]!.map((_, i) => (i * 7919) % count);
    const scatter = Array.from({ length: count }, () => [Math.random() - 0.5, Math.random() - 0.5] as Point);
    let width = 0;
    let height = 0;
    let elapsed = 0;
    let last = 0;
    let frame = 0;
    let visible = true;

    const draw = () => {
      const step = Math.floor(elapsed / (HOLD + MORPH));
      const t = Math.max(0, (elapsed % (HOLD + MORPH)) - HOLD) / MORPH;
      const e = t * t * (3 - 2 * t);
      const burst = Math.sin(Math.PI * t);
      const from = shapes[step % shapes.length]!;
      const to = shapes[(step + 1) % shapes.length]!;
      const scale = Math.min(width, height) / 420;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#39FF14";
      for (let i = 0; i < count; i++) {
        const a = from[step % 2 ? order[i]! : i]!;
        const b = to[step % 2 ? i : order[i]!]!;
        const x = a[0] + (b[0] - a[0]) * e;
        const y = a[1] + (b[1] - a[1]) * e;
        ctx.fillRect(
          width / 2 + (x - 256) * scale + scatter[i]![0] * burst * width * 0.6,
          height / 2 + (y - 256) * scale + scatter[i]![1] * burst * height * 0.6,
          2,
          2,
        );
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const delta = last ? Math.min(now - last, 50) : 0;
      last = now;
      if (!visible || document.hidden || pausedRef.current) return;
      elapsed += delta;
      draw();
    };

    resize();
    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    const views = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
    });
    views.observe(canvas);
    if (animated) frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      views.disconnect();
    };
  }, [animated]);

  return (
    <div className="ink-dark relative bg-bg">
      <canvas ref={ref} aria-hidden="true" className="block h-48 w-full sm:h-64" />
      {animated ? (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Reprendre l'animation" : "Mettre en pause l'animation"}
          className="absolute bottom-2 left-2 flex size-11 items-center justify-center rounded-full border border-white/20 text-text"
        >
          <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span>
        </button>
      ) : null}
    </div>
  );
}
