"use client";

// Bande lumineuse qui balaye l'écran à chaque changement de page (400 ms). Posée par-dessus le contenu
// déjà affiché, sans bloquer les clics. Rien au premier chargement ni hors niveau « full ».
import { usePathname } from "next/navigation";
import { useState } from "react";

export default function PageSweep() {
  const pathname = usePathname();
  const [state, setState] = useState({ pathname, turn: 0 });
  if (state.pathname !== pathname) setState({ pathname, turn: state.turn + 1 });

  return state.turn > 0 ? <div key={state.turn} aria-hidden="true" className="page-sweep" /> : null;
}
