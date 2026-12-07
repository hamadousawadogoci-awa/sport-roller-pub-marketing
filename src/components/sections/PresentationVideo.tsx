"use client";

// Vidéo de présentation (export de /motion, 1:37, avec voix off) sur l'accueil.
// Niveau « full » : la vidéo arrive en carte, la section se fixe (ScrollTrigger) et la carte s'agrandit au défilement,
// deux bandes noires la dévoilent puis le titre sort de son masque. Lecture muette en boucle quand elle est visible.
// Lite : carte fixe, lecture automatique muette quand elle est visible. Mouvement réduit, économie de données, connexion lente, sans JavaScript : poster et commandes, lecture au clic.
// Rien n'est téléchargé avant l'approche (preload="none"). Fichier léger (360p) sous 1024 px.
import { useEffect, useRef } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { getDeviceTier, shouldUsePosterOnly } from "@/lib/device-tier";
import { gsap, useGSAP } from "@/lib/gsap";
import "./presentation-video.css";

const VIDEO = {
  small: "/media/optimise/motion-presentation-360.mp4",
  large: "/media/optimise/motion-presentation-1080.mp4",
  poster: "/media/optimise/motion-presentation-poster.webp",
} as const;

export default function PresentationVideo() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { tier } = useImmersion();

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // Lecture automatique (muette, 360p léger) sur tous les appareils sauf mouvement réduit, économie de données ou connexion lente
    const auto = !shouldUsePosterOnly(getDeviceTier());
    let visible = false;
    let stoppedByUs = false;
    let stoppedByVisitor = false;

    const load = () => {
      if (video.getAttribute("src")) return;
      video.src = window.matchMedia("(min-width: 1024px)").matches ? VIDEO.large : VIDEO.small;
    };
    const sync = () => {
      if (visible && !document.hidden) {
        load();
        if (auto && !stoppedByVisitor && video.paused) void video.play().catch(() => {});
      } else if (!video.paused) {
        stoppedByUs = true;
        video.pause();
      }
    };
    // Une pause demandée par le visiteur est respectée
    const onPause = () => {
      if (!stoppedByUs) stoppedByVisitor = true;
      stoppedByUs = false;
    };
    const onPlay = () => {
      stoppedByVisitor = false;
    };

    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          load();
          near.disconnect();
        }
      },
      { rootMargin: "60% 0px" },
    );
    const seen = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        sync();
      },
      { threshold: 0.35 },
    );
    near.observe(video);
    seen.observe(video);
    video.addEventListener("pause", onPause);
    video.addEventListener("play", onPlay);
    document.addEventListener("visibilitychange", sync);

    return () => {
      near.disconnect();
      seen.disconnect();
      video.removeEventListener("pause", onPause);
      video.removeEventListener("play", onPlay);
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, [tier]);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || getDeviceTier() !== "full") return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference) and (min-height: 600px)", () => {
        const q = gsap.utils.selector(section);
        section.dataset.cinema = "";
        const mobile = window.matchMedia("(max-width: 767px)").matches;
        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: q(".pv-stage")[0],
            start: "top top",
            end: mobile ? "+=120%" : "+=140%",
            pin: true,
            scrub: mobile ? true : 0.5,
            refreshPriority: 1,
            invalidateOnRefresh: true,
          },
        });
        timeline
          .fromTo(q(".pv-frame"), { scale: 0.7 }, { scale: 1, duration: 0.55 }, 0)
          .fromTo(q(".pv-screen"), { clipPath: "inset(0% round 28px)" }, { clipPath: "inset(0% round 0px)", duration: 0.55 }, 0)
          .fromTo(q(".pv-dim"), { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.05)
          .to(q(".pv-border"), { opacity: 0, duration: 0.15 }, 0.45)
          .fromTo(q(".pv-band--top"), { yPercent: 0 }, { yPercent: -101, duration: 0.4 }, 0.15)
          .fromTo(q(".pv-band--bottom"), { yPercent: 0 }, { yPercent: 101, duration: 0.4 }, 0.15)
          .fromTo(q(".pv-title"), { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.22 }, 0.55)
          .to({}, { duration: 0.23 }, 0.77);
        return () => {
          delete section.dataset.cinema;
        };
      });
      return () => mm.revert();
    },
    { dependencies: [tier], revertOnUpdate: true },
  );

  return (
    <section ref={sectionRef} aria-labelledby="titre-video" className="pv">
      <div className="pv-stage">
        <div aria-hidden="true" className="pv-dim" />
        <h2 id="titre-video" className="pv-title font-display uppercase">
          Découvrez-nous en vidéo
        </h2>
        <div className="pv-rise">
          <div className="pv-frame">
            <div className="pv-screen">
              <video
                ref={videoRef}
                poster={VIDEO.poster}
                controls
                muted
                loop
                preload="none"
                playsInline
                aria-label="Présentation de Sport Roller Pub Marketing en vidéo (1 min 37, avec voix off)"
              />
              <div aria-hidden="true" className="pv-band pv-band--top" />
              <div aria-hidden="true" className="pv-band pv-band--bottom" />
            </div>
            <div aria-hidden="true" className="pv-border" />
          </div>
        </div>
      </div>
    </section>
  );
}
