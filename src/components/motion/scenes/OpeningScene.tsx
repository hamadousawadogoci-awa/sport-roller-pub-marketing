// Scène 1 (0-5 s) : ouverture. Logo à gauche (contour néon), roue qui arrive en roulant à droite, lignes de vitesse.
// Tout reste hors de la colonne vidéo, qui apparaît en fondu jusqu'à 5 s.
import SceneFallback from "@/components/three/SceneFallback";
import MotionLogo from "../MotionLogo";
import { LEFT_COL, q, q1, SCENE_CLASS, showScene, type BuildArgs } from "../motion-anim";

// Position verticale et longueur de chaque ligne de vitesse (px)
const LEFT_LINES = [
  { y: 250, w: 360 },
  { y: 340, w: 220 },
  { y: 760, w: 300 },
  { y: 850, w: 440 },
  { y: 920, w: 240 },
];
const RIGHT_LINES = [
  { y: 330, w: 260 },
  { y: 470, w: 380 },
  { y: 610, w: 300 },
  { y: 750, w: 220 },
];

export default function OpeningScene() {
  return (
    <section data-scene="opening" aria-label="Ouverture" className={SCENE_CLASS}>
      {LEFT_LINES.map((line) => (
        <div
          key={line.y}
          data-line="left"
          className="absolute left-0 h-1 rounded-full bg-gradient-to-r from-transparent to-neon"
          style={{ top: line.y, width: line.w }}
        />
      ))}
      <div className={`${LEFT_COL} top-[300px] h-[480px]`}>
        <div data-opening-logo className="flex size-full items-center justify-center">
          <MotionLogo size={480} />
        </div>
      </div>

      {RIGHT_LINES.map((line) => (
        <div
          key={line.y}
          data-line="right"
          className="absolute right-0 h-1 rounded-full bg-gradient-to-l from-transparent to-neon"
          style={{ top: line.y, width: line.w }}
        />
      ))}
      <div data-wheel className="absolute left-[1344px] top-[300px] size-[480px]">
        <div className="absolute -inset-[18%] bg-[radial-gradient(closest-side,var(--glow-neon),transparent)] opacity-60" />
        <div data-wheel-spin className="relative size-full">
          <SceneFallback variant="roue" />
        </div>
      </div>
    </section>
  );
}

export function buildOpening({ tl, stage, start, end, reduce }: BuildArgs) {
  const scene = stage.querySelector<HTMLElement>('[data-scene="opening"]');
  if (!scene) return;
  const logo = q1(scene, "[data-opening-logo]");
  const outline = q1(scene, "[data-logo-outline]");
  const wheel = q1(scene, "[data-wheel]");
  const spin = q1(scene, "[data-wheel-spin]");
  const leftLines = q(scene, '[data-line="left"]');
  const rightLines = q(scene, '[data-line="right"]');
  showScene(tl, scene, start, end);

  if (reduce) {
    tl.fromTo([logo, wheel], { opacity: 0 }, { opacity: 1, duration: 0.8, ease: "none" }, start + 0.2)
      .fromTo(outline, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none" }, start + 1)
      .fromTo([logo, wheel], { opacity: 1 }, { opacity: 0, duration: 0.5, ease: "none", immediateRender: false }, end - 0.6);
    return;
  }

  // Lignes de vitesse : elles filent puis s'éteignent
  tl.fromTo(
    leftLines,
    { x: -500, opacity: 0 },
    { x: 0, opacity: 0.9, duration: 0.7, ease: "power3.out", stagger: 0.06 },
    start + 0.15,
  ).to(leftLines, { opacity: 0, duration: 0.6, ease: "none", stagger: 0.04 }, start + 1.3);
  tl.fromTo(
    rightLines,
    { x: 700, opacity: 0 },
    { x: 0, opacity: 0.9, duration: 0.7, ease: "power3.out", stagger: 0.06 },
    start + 0.35,
  ).to(rightLines, { opacity: 0, duration: 0.6, ease: "none", stagger: 0.04 }, start + 1.5);

  // Logo : glisse depuis la gauche, puis le contour néon s'allume en scintillant
  tl.fromTo(
    logo,
    { x: -640, skewX: -10, opacity: 0 },
    { x: 0, skewX: 0, opacity: 1, duration: 0.9, ease: "power3.out" },
    start + 0.2,
  )
    .fromTo(
      outline,
      { opacity: 0 },
      { keyframes: { opacity: [0, 1, 0.35, 1, 0.65, 1] }, duration: 0.7, ease: "none" },
      start + 1.1,
    );

  // Roue : arrive de la droite en roulant (rotation négative = vers la gauche), puis ralentit sur place
  tl.fromTo(wheel, { x: 700, opacity: 0 }, { x: 0, opacity: 1, duration: 1.1, ease: "power3.out" }, start + 0.4)
    .fromTo(spin, { rotation: 0 }, { rotation: -1080, duration: end - start - 0.9, ease: "power1.out" }, start + 0.4);

  // Sortie : le logo repart vers la gauche, la roue vers la droite
  tl.fromTo(
    logo,
    { x: 0, opacity: 1 },
    { x: -400, opacity: 0, duration: 0.5, ease: "power3.in", immediateRender: false },
    end - 0.6,
  ).fromTo(
    wheel,
    { x: 0, opacity: 1 },
    { x: 400, opacity: 0, duration: 0.5, ease: "power3.in", immediateRender: false },
    end - 0.6,
  );
}
