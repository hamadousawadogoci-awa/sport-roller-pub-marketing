// Flyers qui s'échappent de la roue du hero : canvas 2D derrière le texte, mêmes flyers que l'ouverture.
import { FLYER_MARKS, FLYER_PAPERS } from "../flyer-design";

const LIFE = 3.6; // secondes de vol

type Flyer = { age: number; x: number; y: number; vx: number; vy: number; spin: number; size: number; img: HTMLCanvasElement };

const random = (min: number, max: number) => min + Math.random() * (max - min);

function createSprites(): HTMLCanvasElement[] {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => css.getPropertyValue(name).trim();
  return FLYER_PAPERS.map((paper) => {
    const sprite = document.createElement("canvas");
    sprite.width = 36;
    sprite.height = 48;
    const g = sprite.getContext("2d");
    if (g) {
      g.fillStyle = color(paper);
      g.fillRect(0, 0, 36, 48);
      g.fillStyle = color("--color-on-neon");
      FLYER_MARKS.forEach(([x, y, w, h]) => g.fillRect(x, y, w, h));
    }
    return sprite;
  });
}

/**
 * @param wheel élément d'où partent les flyers (sa position est relue à chaque envol)
 * @param text bloc de texte : un flyer qui passe derrière devient très pâle pour laisser lire
 */
export function createHeroFlyers(canvas: HTMLCanvasElement, wheel: HTMLElement, text: HTMLElement) {
  const context = canvas.getContext("2d");
  const sprites = createSprites();
  let flyers: Flyer[] = [];
  let frame = 0;
  let last = 0;
  let wait = 0.4;
  let count = 0;
  let width = 0;
  let height = 0;
  let max = 8;
  let ratio = 1;
  let quiet = { right: 0, bottom: 0 };

  function resize() {
    const box = canvas.getBoundingClientRect();
    const textBox = text.getBoundingClientRect();
    width = box.width;
    height = box.height;
    max = window.innerWidth < 640 ? 4 : 8;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    quiet = { right: textBox.right - box.left, bottom: textBox.bottom - box.top };
    flyers = [];
  }

  function spawn() {
    const box = canvas.getBoundingClientRect();
    const hub = wheel.getBoundingClientRect();
    // Roue sortie de l'écran (défilement) : plus d'envol
    if (hub.left > box.right) return;
    const reach = Math.min(width, 900) / 900;
    flyers.push({
      age: 0,
      x: hub.left - box.left + hub.width / 2 + random(-0.2, 0.2) * hub.width,
      y: hub.top - box.top + hub.height / 2 + random(-0.2, 0.2) * hub.height,
      vx: random(-230, -80) * (0.5 + reach / 2),
      vy: random(-190, -60),
      spin: random(-1.6, 1.6),
      size: random(0.5, 0.8),
      img: sprites[count++ % sprites.length]!,
    });
  }

  function draw(now: number) {
    if (!context) return;
    const delta = Math.min((now - last) / 1000, 0.05);
    last = now;
    wait -= delta;
    if (wait <= 0 && flyers.length < max) {
      spawn();
      wait = LIFE / max;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    flyers = flyers.filter((f) => f.age < LIFE);
    for (const f of flyers) {
      f.age += delta;
      f.vy += 22 * delta;
      f.x += (f.vx + Math.sin(f.age * 3 + f.spin * 4) * 30) * delta;
      f.y += f.vy * delta;
      const fade = Math.min(1, f.age / 0.3, Math.max(0, (LIFE - f.age) / 1.2));
      const behindText = f.x < quiet.right && f.y < quiet.bottom;
      context.save();
      context.globalAlpha = fade * (behindText ? 0.22 : 0.85);
      context.translate(f.x, f.y);
      context.rotate(f.spin * f.age);
      context.drawImage(f.img, -18 * f.size, -24 * f.size, 36 * f.size, 48 * f.size);
      context.restore();
    }
    frame = requestAnimationFrame(draw);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  return {
    start() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    },
    stop,
    destroy() {
      stop();
      observer.disconnect();
      context?.clearRect(0, 0, width, height);
    },
  };
}
