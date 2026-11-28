// Moteur de mouvement du carrousel 3D des prestations (aucun React ici, rien n'est rendu : il calcule un angle).
//
//  - glisser (souris, doigt) : seuil de 8 px puis prise en charge ; le défilement vertical de la page reste libre
//    (touch-action: pan-y côté CSS) ;
//  - relâchement : inertie (la vitesse mesurée décroît par friction), puis aimantation douce (ressort amorti)
//    sur la carte la plus proche ;
//  - rotation automatique par paliers (une carte toutes les `dwellMs`), suspendue tant qu'une « retenue » existe
//    (survol, focus clavier, doigt posé, hors écran, onglet masqué, pause demandée) ;
//  - la boucle requestAnimationFrame ne tourne que pendant un mouvement : au repos, aucun calcul.
// L'angle est appliqué par l'appelant (onRotate) en transform / opacity uniquement.

export type CarouselMotion = {
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  /** Ajoute ou retire une retenue de la rotation automatique (clé libre : "hover", "focus", "user"…). */
  setHold: (key: string, on: boolean) => void;
  destroy: () => void;
};

type Options = {
  /** Zone sensible au glisser */
  element: HTMLElement;
  count: number;
  /** Pause entre deux avancées automatiques ; 0 = pas de rotation automatique */
  dwellMs: number;
  /** Degrés d'anneau parcourus par pixel de glisser (suit le rayon réel de l'anneau) */
  getDegPerPx: () => number;
  /** Appelé à chaque image avec l'angle courant de l'anneau (degrés, croissant vers la carte suivante) */
  onRotate: (rotation: number) => void;
};

const SLOP_PX = 8; // en dessous : c'est un tap / un clic, pas un glissé
const STIFFNESS = 30;
const DAMPING = 2 * Math.sqrt(STIFFNESS); // amortissement critique : aucun rebond
const FRICTION = 4; // par seconde
const COAST_MIN_SPEED = 45; // °/s : en dessous, l'inertie est finie et on aimante
const MAX_SPEED = 900; // °/s
const SAMPLE_WINDOW_MS = 100;
const SNAP_LOOKAHEAD_S = 0.15;

type Mode = "idle" | "drag" | "coast" | "snap";

export function createCarouselMotion({ element, count, dwellMs, getDegPerPx, onRotate }: Options): CarouselMotion {
  const step = 360 / count;
  let rotation = 0;
  let velocity = 0;
  let target = 0;
  let mode: Mode = "idle";
  let frame = 0;
  let lastTime = 0;
  let timer = 0;

  let pressed = false;
  let pointerId = -1;
  let startX = 0;
  let startY = 0;
  let startRotation = 0;
  let degPerPx = 0.2;
  let suppressClick = false;
  let samples: Array<{ t: number; r: number }> = [];
  // Hors écran tant que l'observateur n'a pas dit le contraire : rien ne tourne avant d'être vu
  const holds = new Set<string>(["offscreen"]);

  const snapTo = (angle: number) => {
    target = angle;
    mode = "snap";
  };
  const nearest = (angle: number) => Math.round(angle / step) * step;

  const schedule = () => {
    window.clearTimeout(timer);
    timer = 0;
    if (dwellMs <= 0 || mode !== "idle" || holds.size > 0) return;
    timer = window.setTimeout(() => {
      timer = 0;
      if (mode !== "idle" || holds.size > 0) return;
      snapTo(nearest(target) + step);
      kick();
    }, dwellMs);
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min((now - lastTime) / 1000, 1 / 30);
    lastTime = now;
    if (mode === "coast") {
      velocity *= Math.exp(-FRICTION * dt);
      rotation += velocity * dt;
      if (Math.abs(velocity) < COAST_MIN_SPEED) snapTo(nearest(rotation + velocity * SNAP_LOOKAHEAD_S));
    } else if (mode === "snap") {
      velocity += (STIFFNESS * (target - rotation) - DAMPING * velocity) * dt;
      rotation += velocity * dt;
      if (Math.abs(target - rotation) < 0.03 && Math.abs(velocity) < 0.6) {
        rotation = target;
        velocity = 0;
        mode = "idle";
      }
    }
    onRotate(rotation);
    if (mode === "idle") {
      schedule();
      return;
    }
    frame = requestAnimationFrame(tick);
  };

  function kick() {
    if (frame) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const release = () => {
    pressed = false;
    holds.delete("press");
    if (mode === "idle") schedule();
  };

  const onDown = (e: PointerEvent) => {
    if (pressed || (e.pointerType === "mouse" && e.button !== 0)) return;
    pressed = true;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    suppressClick = false;
    degPerPx = getDegPerPx();
    holds.add("press");
    window.clearTimeout(timer);
    timer = 0;
  };

  const onMove = (e: PointerEvent) => {
    if (!pressed || e.pointerId !== pointerId) return;
    if (mode !== "drag") {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) < SLOP_PX && Math.abs(dy) < SLOP_PX) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        release(); // geste vertical : le défilement de la page reprend la main
        return;
      }
      mode = "drag";
      velocity = 0;
      startX = e.clientX;
      startRotation = rotation;
      samples = [];
      suppressClick = true;
      try {
        element.setPointerCapture(pointerId);
      } catch {
        // pointeur déjà relâché : sans importance
      }
      kick();
    }
    rotation = startRotation - (e.clientX - startX) * degPerPx;
    samples.push({ t: e.timeStamp, r: rotation });
    while (samples.length > 1 && e.timeStamp - (samples[0]?.t ?? 0) > SAMPLE_WINDOW_MS * 2) samples.shift();
  };

  const onUp = (e: PointerEvent) => {
    if (!pressed || e.pointerId !== pointerId) return;
    if (mode === "drag") {
      if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
      const first = samples.find((s) => e.timeStamp - s.t <= SAMPLE_WINDOW_MS);
      const elapsed = first ? (e.timeStamp - first.t) / 1000 : 0;
      const speed = first && elapsed > 0.01 ? (rotation - first.r) / elapsed : 0;
      velocity = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, speed));
      if (Math.abs(velocity) >= COAST_MIN_SPEED) mode = "coast";
      else snapTo(nearest(rotation));
      kick();
      // Le « click » qui suit un glissé est ignoré (voir plus bas) ; l'indicateur est remis à zéro juste après
      window.setTimeout(() => (suppressClick = false), 60);
    }
    release();
  };

  const onClickCapture = (e: MouseEvent) => {
    if (!suppressClick) return;
    e.preventDefault();
    e.stopPropagation();
  };

  element.addEventListener("pointerdown", onDown);
  element.addEventListener("pointermove", onMove);
  element.addEventListener("pointerup", onUp);
  element.addEventListener("pointercancel", onUp);
  element.addEventListener("click", onClickCapture, true);

  return {
    next: () => {
      if (mode === "drag") return;
      snapTo((Math.round(target / step) + 1) * step);
      kick();
    },
    prev: () => {
      if (mode === "drag") return;
      snapTo((Math.round(target / step) - 1) * step);
      kick();
    },
    goTo: (index) => {
      if (mode === "drag") return;
      const base = Math.round(target / step);
      let delta = (((index - base) % count) + count) % count;
      if (delta > count / 2) delta -= count;
      snapTo((base + delta) * step);
      kick();
    },
    setHold: (key, on) => {
      if (on) {
        holds.add(key);
        window.clearTimeout(timer);
        timer = 0;
      } else {
        holds.delete(key);
        schedule();
      }
    },
    destroy: () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      window.clearTimeout(timer);
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointercancel", onUp);
      element.removeEventListener("click", onClickCapture, true);
    },
  };
}
