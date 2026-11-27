"use client";

// Défilement doux (Lenis) synchronisé avec GSAP ScrollTrigger.
// Désactivé si le visiteur préfère moins d'animations. L'instance est exposée par src/lib/lenis.ts.
import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { setLenis } from "@/lib/lenis";

export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis();
    setLenis(lenis);
    lenis.on("scroll", ScrollTrigger.update);

    // GSAP pilote la boucle : un seul "ticker" pour Lenis et ScrollTrigger
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(raf);
      setLenis(null);
      lenis.destroy();
    };
  }, []);

  return null;
}
