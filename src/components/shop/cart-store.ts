"use client";
// Panier côté navigateur : seulement { variantId, quantity }. Aucun prix n'est stocké ni envoyé :
// le serveur relit les prix et le stock dans la base (CLAUDE.md §7 règle 2).
import { useSyncExternalStore } from "react";

export type CartItem = { variantId: string; quantity: number };

const KEY = "srpm-cart-v1";
const MAX_QTY = 20;
const MAX_LINES = 20;
const EMPTY: readonly CartItem[] = [];

let cache: readonly CartItem[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const { variantId, quantity } = r as Record<string, unknown>;
    if (typeof variantId !== "string" || !/^[A-Za-z0-9_-]{8,40}$/.test(variantId)) continue;
    const q = Math.min(MAX_QTY, Math.max(1, Math.floor(Number(quantity)) || 1));
    if (!out.some((i) => i.variantId === variantId)) out.push({ variantId, quantity: q });
  }
  return out.slice(0, MAX_LINES);
}

function load() {
  if (loaded) return;
  loaded = true;
  try {
    cache = sanitize(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    cache = EMPTY;
  }
}

function commit(next: CartItem[]) {
  cache = next.length ? next : EMPTY;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* navigation privée : le panier reste en mémoire pour la session */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart() {
  const items = useSyncExternalStore(
    subscribe,
    () => {
      load();
      return cache;
    },
    () => EMPTY,
  );
  return {
    items,
    count: items.reduce((n, i) => n + i.quantity, 0),
    add(variantId: string, quantity = 1) {
      load();
      const next = cache.map((i) => ({ ...i }));
      const line = next.find((i) => i.variantId === variantId);
      if (line) line.quantity = Math.min(MAX_QTY, line.quantity + quantity);
      else next.push({ variantId, quantity: Math.min(MAX_QTY, quantity) });
      commit(sanitize(next));
    },
    setQuantity(variantId: string, quantity: number) {
      load();
      commit(sanitize(cache.map((i) => (i.variantId === variantId ? { ...i, quantity } : i))));
    },
    remove(variantId: string) {
      load();
      commit(cache.filter((i) => i.variantId !== variantId));
    },
    clear() {
      commit([]);
    },
  };
}
