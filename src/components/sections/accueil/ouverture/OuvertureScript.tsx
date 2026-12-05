"use client";

// Script en ligne exécuté à la lecture du HTML (avant React, donc sans attente ni clignotement).
// Côté navigateur (retour sur l'accueil sans rechargement), le type devient inerte : rien n'est rejoué.
import { OUVERTURE_SCRIPT } from "./ouverture-script";

export default function OuvertureScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: OUVERTURE_SCRIPT }}
    />
  );
}
