// Logique de la scène 3 — LA PLUIE DE FLYERS (chargée à la demande par FlyerRain).
//
//  Phase A (minuterie, pas scrubée) : au passage de « top top », les flyers tombent, rebondissent et s'empilent.
//    - niveau full : matter-js (import dynamique, 25 Ko) ; Engine.update dans gsap.ticker, aucun rendu Matter :
//      les positions sont recopiées en transform sur des div. Durée max 1,5 s, moteur détruit à la fin.
//    - niveau lite, ou Matter pas encore chargé : pluie GSAP sans collision (bounce.out).
//    - si le visiteur dépasse la progression 0,25 avant la fin : on fige tout de suite (simulation accélérée).
//  Phase B (scrub 0,6, progression 0,25 → 0,9) : chaque flyer rejoint le rectangle de sa carte, puis fondu flyers → cartes.
//    Carrousel 3D : un seul marqueur data-anim="card" (le carrousel entier). Plusieurs flyers convergent alors vers le
//    rectangle de la carte de face (`[data-flyer-target]`), puis le carrousel apparaît en fondu à leur place.
//    Elle part de la pile mémorisée (px, py, pr) : en remontant elle s'inverse jusqu'à la pile, sans relancer la physique.
//  Écran bas (< 600 px) : pas de sticky, pluie GSAP simple déclenchée à l'arrivée de la scène.
//  Uniquement transform et opacity ; will-change seulement quand la scène est à l'écran.
import { gsap, ScrollTrigger } from "@/lib/gsap";
import type { DeviceTier } from "@/lib/device-tier";

type MatterModule = typeof import("matter-js");

const PHASE_A_MAX_MS = 1500;
const PHASE_A_MIN_MS = 800; // avant ce délai, on ne teste pas l'immobilité (les flyers n'ont pas encore touché le sol)
const PHASE_B_FROM = 0.25; // plus tôt qu'à l'origine (0,35) : moins de temps mort une fois la pile au sol
const PHASE_B_TO = 0.9;
const DECOR_COUNT = 10;
/** Nombre de flyers qui se fondent dans le carrousel (marqueur unique) : ordinateur / mobile */
const CAROUSEL_FLYERS = { desktop: 8, mobile: 5 };
const FLOOR_PAD = 6; // px entre le sol et le bas de la scène
/** Part des flyers déjà visibles en haut de l'écran dès le début de la pluie (pas d'écran vide à l'entrée) */
const VISIBLE_AT_START = 0.5;
/** La pluie démarre quand le haut de la scène atteint ce point de l'écran, avant l'épinglage */
const RAIN_START = "top 12%"; // juste avant l'épinglage : les flyers tombent à l'écran, pas hors champ

// Dessin des flyers, en code (décoratif : le conteneur est aria-hidden). Titres sans promesse commerciale.
const flyerHtml = (title: string) =>
  `<i class="rf-head"><i class="rf-logo"></i><i class="rf-tag"></i></i><b class="rf-title">${title}</b>` +
  `<i class="rf-line"></i><i class="rf-line rf-line--short"></i><i class="rf-fold"></i>`;
const FLYER_HTML = ["PUB", "FLYER", "ROLLER"].map(flyerHtml);

type Flyer = {
  el: HTMLElement;
  /** Carte rejointe en phase B ; absent = flyer décoratif (s'efface) */
  card: HTMLElement | null;
  w: number;
  h: number;
  /** Pile : coordonnées de transform (coin haut gauche) et rotation en degrés */
  px: number;
  py: number;
  pr: number;
  /** Cible (rectangle de la carte) */
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  setX: (v: number) => void;
  setY: (v: number) => void;
  setR: (v: number) => void;
  setSX: (v: number) => void;
  setSY: (v: number) => void;
  setO: (v: number) => void;
};

const clamp01 = gsap.utils.clamp(0, 1);
const rand = gsap.utils.random;
/** Ramène un angle en degrés dans ]-180, 180] : la rotation vers 0 prend le chemin le plus court. */
const wrapDeg = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

export function initServices(section: HTMLElement, tier: DeviceTier): () => void {
  const stage = section.querySelector<HTMLElement>('[data-anim="stage"]');
  const layer = section.querySelector<HTMLElement>('[data-anim="flyers"]');
  const cards = gsap.utils.toArray<HTMLElement>('[data-anim="card"]', section);
  if (!stage || !layer || cards.length === 0) return () => {};
  // Un seul élément marqué = le carrousel : sa cible visuelle est la carte de face, pas son rectangle entier
  const isCarousel = cards.length === 1;

  // Amélioration progressive : on ne masque les cartes que si la scène est encore hors écran
  if (section.getBoundingClientRect().top < window.innerHeight) return () => {};

  // Matter est chargé maintenant (la scène est à un écran) ; s'il n'est pas prêt à l'arrivée, repli sur la pluie GSAP
  let matter: MatterModule | null = null;
  let disposed = false;
  if (tier === "full") {
    void import("matter-js").then((mod) => {
      if (!disposed) matter = (mod as { default?: MatterModule }).default ?? mod;
    });
  }

  const mm = gsap.matchMedia();
  mm.add(
    // `always` : gsap.matchMedia n'exécute la fonction que si AU MOINS UNE condition correspond ; sans elle, un écran
    // d'ordinateur ordinaire (ni mobile, ni bas, ni mouvement réduit) ne lançait jamais l'animation.
    { always: "(min-width: 0px)", isMobile: "(max-width: 767px)", reduce: "(prefers-reduced-motion: reduce)", short: "(max-height: 599px)" },
    (ctx) => {
      const { isMobile, reduce, short } = ctx.conditions ?? {};
      if (reduce) return; // grille affichée directement, sans flyers (CSS `calm:` + aucun masquage)

      let flyerCount = 0;
      const w = isMobile ? 52 : 72;
      const h = isMobile ? 72 : 100;
      const decorCount = !isMobile && !short && tier === "full" ? DECOR_COUNT : 0;

      // ----- Flyers : clones décoratifs, un par carte (+ des flyers de décor sur ordinateur) -----
      const makeFlyer = (card: HTMLElement | null): Flyer => {
        const el = document.createElement("div");
        el.className = card ? "rain-flyer" : "rain-flyer rain-flyer--decor";
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.fontSize = `${w}px`; // le dessin est en em : il suit la taille du flyer
        el.innerHTML = FLYER_HTML[flyerCount++ % FLYER_HTML.length] ?? "";
        layer.appendChild(el);
        gsap.set(el, { opacity: 0, x: 0, y: -(h + 20) });
        const setter = (prop: string, unit?: string) => gsap.quickSetter(el, prop, unit) as (v: number) => void;
        return {
          el,
          card,
          w,
          h,
          px: 0,
          py: -(h + 20),
          pr: 0,
          tx: 0,
          ty: 0,
          sx: 1,
          sy: 1,
          setX: setter("x", "px"),
          setY: setter("y", "px"),
          setR: setter("rotation", "deg"),
          setSX: setter("scaleX"),
          setSY: setter("scaleY"),
          setO: setter("opacity"),
        };
      };
      const targets = isCarousel
        ? Array.from({ length: isMobile ? CAROUSEL_FLYERS.mobile : CAROUSEL_FLYERS.desktop }, () => cards[0] as HTMLElement)
        : cards;
      const flyers: Flyer[] = [
        ...targets.map((card) => makeFlyer(card)),
        ...Array.from({ length: decorCount }, () => makeFlyer(null)),
      ];
      const setCardOpacity = cards.map((card) => gsap.quickSetter(card, "opacity") as (v: number) => void);

      // Les cartes sont masquées (la scène est hors écran, voir plus haut) jusqu'à la fin de la phase B
      gsap.set(cards, { opacity: 0 });

      let width = stage.clientWidth;
      let height = stage.clientHeight;

      // Rectangle de chaque carte, relatif à la scène (on ne mesure que des différences : valable collée ou non)
      const measure = () => {
        width = stage.clientWidth;
        height = stage.clientHeight;
        const origin = stage.getBoundingClientRect();
        flyers.forEach((f) => {
          if (!f.card) return;
          const r = (isCarousel ? f.card.querySelector<HTMLElement>("[data-flyer-target]") : null)?.getBoundingClientRect() ?? f.card.getBoundingClientRect();
          f.tx = r.left - origin.left + r.width / 2 - f.w / 2;
          f.ty = r.top - origin.top + r.height / 2 - f.h / 2;
          // Échelle uniforme : le dessin du flyer ne doit pas être étiré
          f.sx = f.sy = Math.min(r.width / f.w, r.height / f.h);
        });
      };

      // Pile « au repos » : 2 rangées le long du sol, légèrement désordonnées (mode lite, ou simulation sans Matter)
      const layoutPile = () => {
        const perRow = Math.max(1, Math.ceil(flyers.length / 2));
        const step = perRow > 1 ? Math.min(w * 1.1, (width - w) / (perRow - 1)) : 0;
        flyers.forEach((f, i) => {
          const row = Math.floor(i / perRow);
          const inRow = Math.min(perRow, flyers.length - row * perRow);
          const start = (width - (inRow - 1) * step - w) / 2;
          f.px = start + (i % perRow) * step + rand(-6, 6);
          f.py = height - FLOOR_PAD - f.h - row * f.h * 0.6 + rand(-4, 4);
          f.pr = rand(-28, 28);
        });
      };

      // ----- Phase B : progression 0,25 → 0,9 depuis la pile ; 0,9 → 1 fondu flyers → cartes -----
      const ease = gsap.parseEase("power2.inOut");
      const proxy = { p: 0 };
      let lastP = -1;
      let settled = false; // la pile est figée et mémorisée : la phase B peut l'utiliser

      function applyProgress(p: number) {
        if (!settled) return; // la physique (ou la pluie GSAP) pilote encore les positions
        lastP = p;
        const e = ease(clamp01((p - PHASE_B_FROM) / (PHASE_B_TO - PHASE_B_FROM)));
        const fade = clamp01((p - PHASE_B_TO) / (1 - PHASE_B_TO));
        const decorFade = clamp01((p - PHASE_B_FROM) / 0.3);
        flyers.forEach((f) => {
          f.setX(f.card ? f.px + (f.tx - f.px) * e : f.px);
          f.setR(f.card ? f.pr * (1 - e) : f.pr);
          f.setSX(f.card ? 1 + (f.sx - 1) * e : 1);
          f.setSY(f.card ? 1 + (f.sy - 1) * e : 1);
          if (f.card) {
            f.setY(f.py + (f.ty - f.py) * e);
            f.setO(1 - fade);
          } else {
            // flyers de décor : s'effacent en retombant légèrement
            f.setY(f.py + decorFade * 40);
            f.setO(1 - decorFade);
          }
        });
        setCardOpacity.forEach((set) => set(fade));
      }

      const settle = () => {
        flyers.forEach((f) => (f.pr = wrapDeg(f.pr)));
        settled = true;
        applyProgress(proxy.p);
      };

      // ----- Phase A : matter-js -----
      let physics: { fastForward: () => void; dispose: () => void } | null = null;
      let rainTimeline: gsap.core.Timeline | null = null;

      const runPhysics = (M: MatterModule, instant: boolean) => {
        const { Engine, Bodies, Body, Composite } = M;
        const engine = Engine.create();
        engine.gravity.y = 1;
        engine.gravity.scale = 0.0022; // réglé pour tomber de la scène en ≈ 1 s
        const bodies = flyers.map((f, i) => {
          // Les premiers flyers naissent déjà visibles dans le haut de la scène, les autres arrivent de plus haut
          const y = i < flyers.length * VISIBLE_AT_START ? rand(f.h * 0.4, height * 0.28) : -rand(40, height * 0.55);
          const body = Bodies.rectangle(rand(f.w, Math.max(f.w + 1, width - f.w)), y, f.w, f.h, {
            restitution: 0.5,
            frictionAir: 0.02,
            friction: 0.3,
            angle: rand(-Math.PI, Math.PI),
          });
          Body.setAngularVelocity(body, rand(-0.12, 0.12));
          return body;
        });
        // Sol et murs statiques bornent le monde à la scène
        const walls = [
          Bodies.rectangle(width / 2, height - FLOOR_PAD + 30, width * 2, 60, { isStatic: true }),
          Bodies.rectangle(-30, -height, 60, height * 4, { isStatic: true }),
          Bodies.rectangle(width + 30, -height, 60, height * 4, { isStatic: true }),
        ];
        Composite.add(engine.world, [...bodies, ...walls]);

        flyers.forEach((f) => gsap.to(f.el, { opacity: 1, duration: 0.3, overwrite: "auto" })); // apparition douce
        const copy = () =>
          bodies.forEach((body, i) => {
            const f = flyers[i];
            if (!f) return;
            f.px = body.position.x - f.w / 2;
            f.py = body.position.y - f.h / 2;
            f.pr = (body.angle * 180) / Math.PI;
            f.setX(f.px);
            f.setY(f.py);
            f.setR(f.pr);
          });
        const resting = () => bodies.every((b) => b.speed < 0.25 && Math.abs(b.angularSpeed) < 0.01 && b.position.y > 0);

        let elapsed = 0;
        let destroyed = false;
        const dispose = () => {
          if (destroyed) return;
          destroyed = true;
          gsap.ticker.remove(tick);
          // Moteur détruit après la phase A : plus aucun calcul ensuite
          Composite.clear(engine.world, false);
          Engine.clear(engine);
          physics = null;
        };
        const finish = () => {
          copy();
          dispose();
          settle();
        };
        function tick(_time: number, deltaTime: number) {
          elapsed += deltaTime;
          Engine.update(engine, Math.min(deltaTime, 1000 / 30));
          copy();
          if (elapsed >= PHASE_A_MAX_MS || (elapsed >= PHASE_A_MIN_MS && resting())) finish();
        }
        // Simulation accélérée, sans affichage image par image : phase B atteinte avant la fin de la pluie
        const fastForward = () => {
          gsap.ticker.remove(tick);
          for (let t = elapsed; t < PHASE_A_MAX_MS + 600 && !(t > PHASE_A_MIN_MS && resting()); t += 1000 / 60) {
            Engine.update(engine, 1000 / 60);
          }
          finish();
        };
        physics = { fastForward, dispose };
        if (instant) fastForward();
        else gsap.ticker.add(tick);
      };

      // ----- Phase A : repli GSAP, sans collision (mode lite, ou Matter pas encore chargé) -----
      const runGsapRain = () => {
        layoutPile();
        const fromY = -window.innerHeight * 1.2;
        const tl = gsap.timeline({ onComplete: settle });
        rainTimeline = tl;
        flyers.forEach((f, i) => {
          f.setO(1);
          const visibleAtStart = i < flyers.length * VISIBLE_AT_START;
          tl.fromTo(
            f.el,
            { x: f.px, y: visibleAtStart ? rand(0, height * 0.2) : fromY, rotation: rand(-200, 200) },
            { y: f.py, rotation: f.pr, duration: 1.1, ease: "bounce.out" },
            i * 0.06,
          );
        });
      };

      let started = false; // la phase A est lancée une seule fois ; en remontant on ne rejoue rien
      const startRain = (instant: boolean) => {
        if (started) return;
        started = true;
        measure();
        if (matter) runPhysics(matter, instant);
        else if (instant) {
          layoutPile();
          settle();
        } else runGsapRain();
      };

      // Fige la pluie en cours (progression > 0,25 avant la fin)
      const freeze = () => {
        if (!started || settled) return;
        if (physics) {
          physics.fastForward();
        } else {
          rainTimeline?.kill();
          rainTimeline = null;
          layoutPile();
          settle();
        }
      };

      const cleanup = () => {
        physics?.dispose();
        rainTimeline?.kill();
        flyers.forEach((f) => f.el.remove());
        gsap.set(cards, { clearProps: "opacity" });
      };

      // ----- Écran bas : pas de sticky, pluie GSAP simple directement vers les cartes -----
      if (short) {
        let tl: gsap.core.Timeline | null = null;
        const trigger = ScrollTrigger.create({
          trigger: section,
          start: "top 75%",
          once: true,
          onEnter: () => {
            measure();
            const t = gsap.timeline();
            tl = t;
            flyers.forEach((f, i) => {
              if (!f.card) return;
              const at = i * 0.06;
              t.fromTo(
                f.el,
                { x: f.tx, y: -height, rotation: rand(-200, 200), scaleX: f.sx, scaleY: f.sy, opacity: 1 },
                { y: f.ty, rotation: 0, duration: 1.1, ease: "bounce.out" },
                at,
              )
                .to(f.el, { opacity: 0, duration: 0.25 }, at + 1.1)
                .to(f.card, { opacity: 1, duration: 0.25 }, at + 1.1);
            });
          },
        });
        return () => {
          trigger.kill();
          tl?.kill();
          cleanup();
        };
      }

      measure();
      // Proxy scrubé : lisse la progression (scrub 0,6) ; applyProgress en déduit les transforms
      const scrub = gsap.to(proxy, {
        p: 1,
        ease: "none",
        onUpdate: () => {
          if (proxy.p !== lastP) applyProgress(proxy.p);
        },
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.6,
          invalidateOnRefresh: true,
          onEnter: (self) => startRain(self.progress >= PHASE_B_FROM),
          onEnterBack: (self) => startRain(self.progress >= PHASE_B_FROM),
          onUpdate: (self) => {
            if (self.progress < PHASE_B_FROM) return;
            if (!started) startRain(true);
            else freeze();
          },
          onRefresh: () => {
            const previousWidth = width;
            measure();
            if (settled && Math.abs(width - previousWidth) > 1) {
              layoutPile(); // la scène a changé de largeur : la pile est replacée
              lastP = -1;
              applyProgress(proxy.p);
            }
          },
        },
      });

      // La pluie démarre avant l'épinglage : à l'arrivée de la scène, les flyers sont déjà en train de tomber
      const earlyStart = ScrollTrigger.create({
        trigger: section,
        start: RAIN_START,
        once: true,
        onEnter: () => startRain(false),
      });

      // will-change seulement quand la scène est à l'écran
      const visibility = ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          flyers.forEach((f) => {
            f.el.style.willChange = self.isActive ? "transform" : "";
          });
        },
      });

      return () => {
        earlyStart.kill();
        visibility.kill();
        scrub.kill();
        cleanup();
      };
    },
  );

  // Les déclencheurs sont créés après coup, dans le désordre : on remet l'ensemble en ordre
  ScrollTrigger.sort();
  ScrollTrigger.refresh();

  return () => {
    disposed = true;
    mm.revert();
  };
}
