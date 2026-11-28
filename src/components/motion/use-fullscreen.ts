"use client";

// Plein écran sur le conteneur racine, avec repli webkit (Safari).
import { useCallback, useEffect, useState, type RefObject } from "react";

type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FsDocument = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };

export function useFullscreen(rootRef: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const doc = document as FsDocument;
    const update = () => setIsFullscreen(Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement));
    document.addEventListener("fullscreenchange", update);
    document.addEventListener("webkitfullscreenchange", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      document.removeEventListener("webkitfullscreenchange", update);
    };
  }, []);

  const enter = useCallback(async () => {
    const el = rootRef.current as FsElement | null;
    if (!el) return;
    try {
      await (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.());
    } catch {
      // Refusé par le navigateur : on reste en fenêtre
    }
  }, [rootRef]);

  const exit = useCallback(async () => {
    const doc = document as FsDocument;
    try {
      await (doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.());
    } catch {
      // ignoré
    }
  }, []);

  const toggle = useCallback(() => {
    const doc = document as FsDocument;
    return doc.fullscreenElement ?? doc.webkitFullscreenElement ? exit() : enter();
  }, [enter, exit]);

  return { isFullscreen, enter, exit, toggle };
}
