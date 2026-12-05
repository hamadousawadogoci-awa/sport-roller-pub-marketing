"use client";

// Partage le niveau d'immersion (static / lite / full) avec les scènes.
import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { getDeviceTier, SERVER_TIER, subscribeTier, type DeviceTier } from "@/lib/device-tier";

type ImmersionValue = { tier: DeviceTier };

const ImmersionContext = createContext<ImmersionValue>({ tier: SERVER_TIER });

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
  const value = useMemo(() => ({ tier }), [tier]);
  return <ImmersionContext value={value}>{children}</ImmersionContext>;
}

export function useImmersion() {
  return useContext(ImmersionContext);
}
