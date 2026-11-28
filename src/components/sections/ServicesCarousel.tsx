"use client";

// Carrousel 3D des prestations pub (accueil scène 3, /pub, /pub/services). Les données viennent du serveur
// (ServicesGrid → getPublicServices) ; la grille statique arrive en `children`, rendue côté serveur.
//
// Repli : la grille statique (vrais liens, photos visibles) et le carrousel sont tous deux dans le HTML. Le CSS décide :
//   - variante `calm:` (mouvement réduit, JavaScript désactivé, ou niveau d'immersion « static ») → grille seule ;
//   - sinon → carrousel (géométrie en CSS : il est déjà en place avant l'hydratation, sans saut), la grille est masquée.
// Le script (carousel-motion.ts) ne fait qu'animer : il n'est actif que hors `calm`.
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getDeviceTier, SERVER_TIER, subscribeTier } from "@/lib/device-tier";
import { createCarouselMotion, type CarouselMotion } from "./carousel-motion";
import styles from "./ServicesCarousel.module.css";
import ServiceIcon from "./ServiceIcon";
import type { ServicePhoto } from "@/content/services";

export type CarouselService = { slug: string; nom: string; court: string; photo?: ServicePhoto };

/** En dessous, un anneau n'a pas de sens : la grille reste affichée. */
const MIN_CARDS = 4;
const DWELL_MS = 4500;
const RAD = Math.PI / 180;

// Niveau d'immersion lu directement (comme ImmersionProvider) : ce composant sert aussi hors de l'accueil, qui n'a pas de fournisseur
function subscribe(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  const unsubscribeTier = subscribeTier(onChange);
  return () => {
    query.removeEventListener("change", onChange);
    unsubscribeTier();
  };
}

const wrapAngle = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** Opacité selon le cosinus de l'angle de la carte : 1 de face, ~0,5 sur les côtés, 0 de dos */
const depthOpacity = (c: number) => (c <= 0 ? 0 : 0.14 + 0.86 * c * c);

function CardPhoto({ photo, eager }: { photo: ServicePhoto; eager: boolean }) {
  const base = `/images/services/${photo.slug}`;
  // Mobile : -640 seulement. Ordinateur : -640, et -1080 pour les écrans à forte densité (cartes de 21 rem au plus).
  return (
    <picture>
      <source media="(min-width: 768px)" type="image/avif" srcSet={`${base}-640.avif 1x, ${base}-1080.avif 2x`} />
      <source media="(min-width: 768px)" type="image/webp" srcSet={`${base}-640.webp 1x, ${base}-1080.webp 2x`} />
      <source type="image/avif" srcSet={`${base}-640.avif`} />
      <source type="image/webp" srcSet={`${base}-640.webp`} />
      <img
        src={`${base}-640.webp`}
        alt={photo.alt}
        width={640}
        height={800}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
      />
    </picture>
  );
}

const ArrowIcon = ({ flip = false }: { flip?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`size-5 ${flip ? "-scale-x-100" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

const controlClass =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-asphalt-edge bg-surface text-text transition-colors hover:border-neon-mid hover:text-neon";

export default function ServicesCarousel({
  services,
  className = "",
  children,
}: {
  services: CarouselService[];
  className?: string;
  /** Grille statique (rendue côté serveur) : repli lisible sans animation */
  children: React.ReactNode;
}) {
  const tier = useSyncExternalStore(subscribe, getDeviceTier, () => SERVER_TIER);
  const calm = tier === "static";
  const count = services.length;
  const enabled = count >= MIN_CARDS;
  const step = 360 / Math.max(count, 1);

  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const photoRefs = useRef<Array<HTMLDivElement | null>>([]);
  const detailRefs = useRef<Array<HTMLDivElement | null>>([]);
  const glowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const motionRef = useRef<CarouselMotion | null>(null);

  const [active, setActive] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const userPausedRef = useRef(false);
  const hoverRef = useRef(false);
  const focusRef = useRef(false);

  useEffect(() => {
    const viewport = viewportRef.current;
    const ring = ringRef.current;
    const root = rootRef.current;
    if (!enabled || calm || !viewport || !ring || !root) return;

    const firstCard = cardRefs.current[0];
    let cardWidth = firstCard?.offsetWidth ?? 250;
    const resizeObserver = new ResizeObserver(() => {
      cardWidth = firstCard?.offsetWidth ?? cardWidth;
    });
    resizeObserver.observe(viewport);

    let lastIndex = 0;
    const parallax = tier === "full";

    const render = (rotation: number) => {
      ring.style.transform = `rotateY(${-rotation}deg)`;
      const index = ((Math.round(rotation / step) % count) + count) % count;
      if (index !== lastIndex) {
        lastIndex = index;
        setActive(index);
      }
      for (let i = 0; i < count; i++) {
        const angle = wrapAngle(i * step - rotation);
        const c = Math.cos(angle * RAD);
        const card = cardRefs.current[i];
        if (!card) continue;
        // Profondeur : plus la carte est de côté, plus elle s'efface (opacité seulement, pas de filter)
        card.style.opacity = depthOpacity(c).toFixed(3);
        if (c <= 0) continue; // dos de la carte : masqué (backface-visibility), inutile de mettre le reste à jour
        const front = clamp((c - 0.9) / 0.1, 0, 1);
        const detail = detailRefs.current[i];
        const glow = glowRefs.current[i];
        if (detail) detail.style.opacity = front.toFixed(3);
        if (glow) glow.style.opacity = front.toFixed(3);
        const photo = photoRefs.current[i];
        if (photo && parallax) {
          const shift = (-clamp(angle, -60, 60) / 60) * cardWidth * 0.09;
          photo.style.transform = `translate3d(${shift.toFixed(1)}px,0,0) scale(1.2)`;
        }
      }
    };

    const motion = createCarouselMotion({
      element: viewport,
      count,
      dwellMs: DWELL_MS,
      getDegPerPx: () => 1 / RAD / (cardWidth / 2 / Math.tan(Math.PI / count)),
      onRotate: render,
    });
    motionRef.current = motion;
    if (userPausedRef.current) motion.setHold("user", true);
    if (hoverRef.current) motion.setHold("hover", true);
    if (focusRef.current) motion.setHold("focus", true);

    // Hors écran ou onglet masqué : plus aucune rotation automatique
    const visibility = new IntersectionObserver(([entry]) => motion.setHold("offscreen", !entry?.isIntersecting), {
      threshold: 0.2,
    });
    visibility.observe(root);
    const onVisibilityChange = () => motion.setHold("hidden", document.hidden);
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      motionRef.current = null;
      motion.destroy();
      visibility.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, calm, count, step, tier]);

  const setHold = (key: "hover" | "focus", on: boolean) => {
    (key === "hover" ? hoverRef : focusRef).current = on;
    motionRef.current?.setHold(key, on);
    setInteracting(hoverRef.current || focusRef.current);
  };

  const toggleAutoplay = () => {
    const next = !userPausedRef.current;
    userPausedRef.current = next;
    setUserPaused(next);
    motionRef.current?.setHold("user", next);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") motionRef.current?.next();
    else if (e.key === "ArrowLeft") motionRef.current?.prev();
    else return;
    e.preventDefault();
  };

  const current = services[active];
  // Pendant la rotation automatique l'annonce vocale est coupée (elle serait envahissante) ; elle s'active dès que l'on interagit
  const announce = userPaused || interacting;

  return (
    <div className={className} data-calm={calm ? "" : undefined}>
      {enabled && (
        // data-anim="card" : marqueur de la scène 3 (FlyerRain) ; le carrousel entier apparaît quand les flyers l'ont rejoint
        <div data-anim="card" className="calm:hidden">
          <div
            ref={rootRef}
            role="region"
            aria-roledescription="carrousel"
            aria-label="Nos prestations terrain"
            className={styles.root}
            style={{ "--n": count } as React.CSSProperties}
            onKeyDown={onKeyDown}
            onPointerEnter={() => setHold("hover", true)}
            onPointerLeave={() => setHold("hover", false)}
            onFocus={(e) => {
              if (e.target.matches(":focus-visible")) setHold("focus", true);
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setHold("focus", false);
            }}
          >
            {/* Cible des flyers de la scène 3 : rectangle de la carte de face (voir services-timeline.ts) */}
            <div
              aria-hidden="true"
              data-flyer-target=""
              className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2"
              style={{ width: "var(--w)", height: "calc(var(--w) * 1.25)" }}
            />
            <div ref={viewportRef} className={styles.viewport}>
              <div aria-hidden="true" className={styles.floor} />
              <div className={styles.depth}>
                <div ref={ringRef} className={styles.ring}>
                  {services.map((service, i) => {
                    const isActive = i === active;
                    const initialOpacity = depthOpacity(Math.cos(wrapAngle(i * step) * RAD));
                    return (
                      <div
                        key={service.slug}
                        ref={(el) => {
                          cardRefs.current[i] = el;
                        }}
                        role="group"
                        aria-roledescription="diapositive"
                        aria-label={`${i + 1} sur ${count}`}
                        aria-hidden={isActive ? undefined : true}
                        className={styles.card}
                        style={{ transform: `rotateY(${i * step}deg) translateZ(var(--r))`, opacity: initialOpacity }}
                      >
                        <Link
                          href={`/pub/services/${service.slug}`}
                          draggable={false}
                          tabIndex={isActive ? 0 : -1}
                          className={styles.link}
                          onClick={(e) => {
                            // Une carte de côté vient d'abord au premier plan ; la carte de face ouvre la fiche
                            if (isActive || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            motionRef.current?.goTo(i);
                          }}
                        >
                          <div
                            ref={(el) => {
                              photoRefs.current[i] = el;
                            }}
                            className={styles.photo}
                          >
                            {service.photo ? (
                              <CardPhoto photo={service.photo} eager={i === 0} />
                            ) : (
                              <div aria-hidden="true" className={styles.fallback}>
                                <ServiceIcon slug={service.slug} className="size-20 text-neon" />
                              </div>
                            )}
                          </div>
                          <div aria-hidden="true" className={styles.shade} />
                          <div className={styles.caption}>
                            <h3 className="text-[1.5rem] leading-[1.02] text-text md:text-[1.75rem]">{service.nom}</h3>
                            <div
                              ref={(el) => {
                                detailRefs.current[i] = el;
                              }}
                              style={{ opacity: i === 0 ? 1 : 0 }}
                            >
                              <p className={`${styles.clamp} mt-1.5 text-[0.8125rem] leading-snug text-text md:text-sm`}>{service.court}</p>
                              <span aria-hidden="true" className="mt-2 block text-sm font-semibold text-neon">
                                Voir la prestation →
                              </span>
                            </div>
                          </div>
                        </Link>
                        <div
                          ref={(el) => {
                            glowRefs.current[i] = el;
                          }}
                          aria-hidden="true"
                          className={styles.glow}
                          style={{ opacity: i === 0 ? 1 : 0 }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Points sur leur propre ligne, boutons centrés dessous : la flèche « suivant » reste hors de la zone du bouton de contact flottant (bas droite). */}
            <div className="mt-6 flex flex-col items-center gap-3">
              {count <= 9 ? (
                <div className="flex items-center">
                  {services.map((service, i) => (
                    <button
                      key={service.slug}
                      type="button"
                      aria-label={`Afficher : ${service.nom}`}
                      aria-current={i === active ? "true" : undefined}
                      className="group flex h-6 w-6 items-center justify-center"
                      onClick={() => motionRef.current?.goTo(i)}
                    >
                      <span
                        className={`block h-2 rounded-full transition-[width,background-color] duration-300 ${
                          i === active ? "w-5 bg-neon" : "w-2 bg-asphalt-edge group-hover:bg-neon-mid"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <span aria-hidden="true" className="min-w-14 text-center text-sm font-semibold text-text">
                  {active + 1} / {count}
                </span>
              )}
              <div className="flex items-center justify-center gap-3">
                <button type="button" aria-label="Prestation précédente" className={controlClass} onClick={() => motionRef.current?.prev()}>
                  <ArrowIcon flip />
                </button>
                <button
                  type="button"
                  aria-label={userPaused ? "Reprendre la rotation automatique" : "Mettre en pause la rotation automatique"}
                  aria-pressed={userPaused}
                  className={controlClass}
                  onClick={toggleAutoplay}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="currentColor">
                    {userPaused ? <path d="M7 4l13 8-13 8z" /> : <path d="M6 4h4v16H6zM14 4h4v16h-4z" />}
                  </svg>
                </button>
                <button type="button" aria-label="Prestation suivante" className={controlClass} onClick={() => motionRef.current?.next()}>
                  <ArrowIcon />
                </button>
              </div>
            </div>

            <p className="sr-only" aria-live={announce ? "polite" : "off"} aria-atomic="true">
              {current ? `Prestation ${active + 1} sur ${count} : ${current.nom}` : ""}
            </p>
          </div>
        </div>
      )}

      <div className={enabled ? "hidden calm:block" : undefined}>{children}</div>
    </div>
  );
}
