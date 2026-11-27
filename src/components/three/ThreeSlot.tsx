"use client";

// Emplacement d'une scène 3D, à taille réservée (même boîte que le repli SVG : CLS 0).
//  - le repli (SVG rendu côté serveur) est toujours là et reste seul affiché en lite / static,
//    sans WebGL, ou tant que la 3D n'a pas rendu sa première image ;
//  - la 3D n'est montée qu'en niveau « full », après un temps mort du navigateur (requestIdleCallback,
//    2 s au plus), quand l'emplacement est à moins d'un écran, et si aucun autre canvas n'est monté ;
//  - elle est démontée dès que l'emplacement s'éloigne de plus d'un écran ;
//  - fondu enchaîné (opacité) du SVG vers le canvas à la première image rendue.
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { useImmersion } from "@/components/layout/ImmersionProvider";
import { checkWebGL, downgradeToLite } from "@/lib/device-tier";
import type { SceneName } from "./scene-types";

// Chargé à la demande : three et React Three Fiber ne sont pas dans le JS initial
const SceneCanvas = dynamic(() => import("./SceneCanvas"), { ssr: false });

const IDLE_TIMEOUT_MS = 2000;
const FALLBACK_DELAY_MS = 800; // navigateurs sans requestIdleCallback (Safari)

// Verrou global : au plus un <Canvas> monté à la fois
let lockOwner: symbol | null = null;
function acquireLock(owner: symbol): boolean {
  if (lockOwner !== null && lockOwner !== owner) return false;
  lockOwner = owner;
  return true;
}
function releaseLock(owner: symbol) {
  if (lockOwner === owner) lockOwner = null;
}

function whenIdle(callback: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(callback, { timeout: IDLE_TIMEOUT_MS });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(callback, FALLBACK_DELAY_MS);
  return () => window.clearTimeout(id);
}

/** Si la 3D plante (chunk introuvable, shader…), on garde le repli SVG sans casser la page. */
class SceneErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn("Scène 3D indisponible, repli SVG conservé.", error, info.componentStack);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type ThreeSlotProps = {
  scene: SceneName;
  /** Repli serveur (SVG), toujours rendu. */
  fallback: ReactNode;
  /** Sélecteur, dans le repli, de l'élément animé par GSAP dont la scène lit la rotation. */
  driverSelector: string;
};

export default function ThreeSlot({ scene, fallback, driverSelector }: ThreeSlotProps) {
  const { tier } = useImmersion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [driver, setDriver] = useState<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [tabHidden, setTabHidden] = useState(false);
  const failedRef = useRef(false);

  useEffect(() => {
    const root = rootRef.current;
    if (tier !== "full" || !root || failedRef.current) return;

    const owner = Symbol("three-slot");
    let near = false;
    let isMounted = false;
    let cancelIdle: (() => void) | null = null;

    const mount = () => {
      cancelIdle = null;
      if (!near || isMounted) return;
      if (!checkWebGL()) {
        // Pas de WebGL matériel : tout le site passe en lite, le SVG reste en place
        failedRef.current = true;
        downgradeToLite();
        return;
      }
      if (!acquireLock(owner)) return;
      isMounted = true;
      setDriver(root.querySelector<HTMLElement>(driverSelector));
      setMounted(true);
    };

    const unmount = () => {
      cancelIdle?.();
      cancelIdle = null;
      if (!isMounted) return;
      isMounted = false;
      releaseLock(owner);
      setMounted(false);
      setReady(false);
    };

    // Un écran d'avance : on prépare la 3D avant qu'elle soit visible, on la libère quand on s'en éloigne
    const nearObserver = new IntersectionObserver(
      ([entry]) => {
        near = Boolean(entry?.isIntersecting);
        if (near) {
          if (!isMounted && !cancelIdle) cancelIdle = whenIdle(mount);
        } else {
          unmount();
        }
      },
      { rootMargin: "100% 0px" },
    );
    // Pause du rendu dès que l'emplacement n'est plus à l'écran
    const visibleObserver = new IntersectionObserver(([entry]) => setOnScreen(Boolean(entry?.isIntersecting)));
    const onVisibility = () => setTabHidden(document.hidden);

    nearObserver.observe(root);
    visibleObserver.observe(root);
    document.addEventListener("visibilitychange", onVisibility);
    onVisibility();

    return () => {
      nearObserver.disconnect();
      visibleObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      unmount();
    };
  }, [tier, driverSelector]);

  const handleFail = () => {
    failedRef.current = true;
    setMounted(false);
    setReady(false);
    downgradeToLite();
  };

  const showCanvas = tier === "full" && mounted;

  return (
    <div ref={rootRef} className="relative size-full">
      <div
        className="size-full transition-[opacity,visibility] duration-300"
        style={ready ? { opacity: 0, visibility: "hidden", transitionDelay: "150ms" } : undefined}
      >
        {fallback}
      </div>
      {showCanvas && (
        <div
          aria-hidden="true"
          inert
          className="absolute inset-0 transition-opacity duration-300"
          style={{ opacity: ready ? 1 : 0 }}
        >
          <SceneErrorBoundary onError={handleFail}>
            <SceneCanvas
              scene={scene}
              driver={driver}
              paused={!onScreen || tabHidden}
              onReady={() => setReady(true)}
              onFail={handleFail}
            />
          </SceneErrorBoundary>
        </div>
      )}
    </div>
  );
}
