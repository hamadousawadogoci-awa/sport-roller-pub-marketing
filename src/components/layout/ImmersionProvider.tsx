"use client";

// Partage le niveau d'immersion (static / lite / full) et l'état « intro déjà jouée » avec les scènes.
import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { getDeviceTier, SERVER_TIER, subscribeTier, type DeviceTier } from "@/lib/device-tier";

const INTRO_KEY = "srpm-intro-played";

type ImmersionValue = {
  tier: DeviceTier;
  hasPlayedIntro: () => boolean;
  markIntroPlayed: () => void;
};

function hasPlayedIntro() {
  try {
    return sessionStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroPlayed() {
  try {
    sessionStorage.setItem(INTRO_KEY, "1");
  } catch {
    // stockage indisponible (navigation privée stricte) : l'intro pourra se rejouer, sans gravité
  }
}

const ImmersionContext = createContext<ImmersionValue>({
  tier: SERVER_TIER,
  hasPlayedIntro,
  markIntroPlayed,
});

function subscribe(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  const unsubscribeTier = subscribeTier(onChange);
  return () => {
    query.removeEventListener("change", onChange);
    unsubscribeTier();
  };
}

export function ImmersionProvider({ children }: { children: React.ReactNode }) {
  const tier = useSyncExternalStore(subscribe, getDeviceTier, () => SERVER_TIER);
  const value = useMemo(() => ({ tier, hasPlayedIntro, markIntroPlayed }), [tier]);
  return <ImmersionContext value={value}>{children}</ImmersionContext>;
}

export function useImmersion() {
  return useContext(ImmersionContext);
}
