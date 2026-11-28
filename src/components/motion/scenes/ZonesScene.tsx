// Scène 5 (72-86 s) : « Nous intervenons à… » et les communes de src/content/communes.ts, une par une.
// Ordre d'apparition : MOTION_ZONES_FIRST puis le reste dans l'ordre du fichier ; une sur deux à gauche / à droite.
import { communes, type Commune } from "@/content/communes";
import { MOTION_ZONES_FIRST } from "../motion-timeline";
import { LEFT_COL, q, q1, RIGHT_COL, SCENE_CLASS, showScene, slideIn, slideOut, type BuildArgs } from "../motion-anim";

const revealOrder: Commune[] = [
  ...MOTION_ZONES_FIRST.flatMap((slug) => communes.filter((c) => c.slug === slug)),
  ...communes.filter((c) => !(MOTION_ZONES_FIRST as readonly string[]).includes(c.slug)),
];

const leftList = revealOrder.filter((_, i) => i % 2 === 0);
const rightList = revealOrder.filter((_, i) => i % 2 === 1);

function List({ list }: { list: Commune[] }) {
  return (
    <ul className="m-0 list-none p-0">
      {list.map((c) => (
        <li
          key={c.slug}
          data-zone={revealOrder.indexOf(c)}
          className="flex items-center gap-5 font-display text-[92px] uppercase leading-[1.08] text-neon"
        >
          {/* Roue décorative, comme sur le bandeau de l'accueil */}
          <span aria-hidden="true" className="size-[34px] shrink-0 rounded-full border-[6px] border-neon-soft" />
          {c.name}
        </li>
      ))}
    </ul>
  );
}

export default function ZonesScene() {
  return (
    <section data-scene="zones" aria-label="Zones d'intervention" className={SCENE_CLASS}>
      <div className={`${LEFT_COL} top-[120px]`}>
        <h2 data-title className="mb-8 h-[90px] whitespace-nowrap font-display text-[62px] uppercase leading-[1.1] text-text">
          Nous intervenons à…
        </h2>
        <List list={leftList} />
      </div>
      <div className={`${RIGHT_COL} top-[120px]`}>
        <div className="mb-8 h-[90px]" aria-hidden="true" />
        <List list={rightList} />
        <p data-country className="mt-6 font-display text-[64px] uppercase leading-[1.05] text-text">
          et partout en <span className="text-neon">Côte d&apos;Ivoire</span>
        </p>
      </div>
    </section>
  );
}

export function buildZones({ tl, stage, start, end, reduce }: BuildArgs) {
  const scene = stage.querySelector<HTMLElement>('[data-scene="zones"]');
  if (!scene) return;
  showScene(tl, scene, start, end);
  const title = q1(scene, "[data-title]");
  const country = q1(scene, "[data-country]");
  const zones = q(scene, "[data-zone]").sort((a, b) => Number(a.dataset.zone) - Number(b.dataset.zone));

  slideIn(tl, title, "left", start + 0.15, reduce, { distance: 400 });

  // Une commune toutes les 0,55 s, depuis le bord extérieur de sa colonne
  zones.forEach((zone, k) => {
    const side = Number(zone.dataset.zone) % 2 === 0 ? "left" : "right";
    slideIn(tl, zone, side, start + 1.2 + k * 0.55, reduce, { duration: 0.5, distance: 300 });
  });

  slideIn(tl, country, "right", start + 1.2 + zones.length * 0.55 + 0.2, reduce, { distance: 400 });

  const exitAt = end - 0.5;
  slideOut(tl, [title, ...zones.filter((z) => Number(z.dataset.zone) % 2 === 0)], "left", exitAt, reduce, { distance: 400, stagger: 0.02 });
  slideOut(tl, [country, ...zones.filter((z) => Number(z.dataset.zone) % 2 === 1)], "right", exitAt, reduce, { distance: 400, stagger: 0.02 });
}
