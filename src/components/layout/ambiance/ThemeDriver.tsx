"use client";

// Pose sur <html> : data-active-theme (section déclarant data-theme au milieu de l'écran, sinon celui de la page),
// data-motion (niveau d'immersion) et data-hidden (onglet caché : le fond s'arrête).
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { getDeviceTier, subscribeTier } from "@/lib/device-tier";

export default function ThemeDriver() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const motion = () => {
      root.dataset.motion = getDeviceTier();
    };
    const hidden = () => root.toggleAttribute("data-hidden", document.hidden);
    motion();
    hidden();
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    query.addEventListener("change", motion);
    const unsubscribe = subscribeTier(motion);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      query.removeEventListener("change", motion);
      unsubscribe();
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const current = new Set<Element>();
    const seen = new WeakSet<Element>();

    const apply = () => {
      // La plus profonde des sections qui traversent le milieu de l'écran l'emporte
      const active = Array.from(current).filter((el) => el.isConnected && el.tagName !== "MAIN").pop();
      const page = document.querySelector("main[data-theme]");
      root.dataset.activeTheme = (active ?? page)?.getAttribute("data-theme") ?? "neon";
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) current.add(entry.target);
          else current.delete(entry.target);
        }
        apply();
      },
      { rootMargin: "-45% 0px -54% 0px" },
    );

    const scan = () => {
      document.querySelectorAll("[data-theme]").forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        observer.observe(el);
      });
      apply();
    };
    scan();

    // Contenu qui arrive plus tard (changement de page, Suspense)
    let frame = 0;
    const mutations = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scan);
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      observer.disconnect();
    };
  }, [pathname]);

  return null;
}
