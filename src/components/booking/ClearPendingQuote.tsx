"use client";
// Réservation confirmée : on oublie la « demande en attente d'acompte » gardée dans ce navigateur.
import { useEffect } from "react";
import { PENDING_KEY } from "./pending-key";

export default function ClearPendingQuote({ reference }: { reference: string }) {
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PENDING_KEY);
      if (raw && (JSON.parse(raw) as { reference?: string }).reference === reference) window.localStorage.removeItem(PENDING_KEY);
    } catch {
      /* rien à faire */
    }
  }, [reference]);
  return null;
}
