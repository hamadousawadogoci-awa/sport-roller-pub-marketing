// Présentation « motion design » à enregistrer en vidéo. Hors du groupe (site) : ni en-tête, ni pied de page,
// ni bouton flottant, ni défilement doux. Non indexée, absente du menu et du plan du site.
// /motion = lecteur avec commandes ; /motion?record=1 = plein écran sans aucune commande (pour l'enregistrement).
import type { Metadata } from "next";
import MotionEntry from "@/components/motion/MotionEntry";

export const metadata: Metadata = {
  title: "Présentation motion | Sport Roller Pub Marketing",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      {/* Aucun défilement sur cette page, quelle que soit la taille d'écran */}
      <style>{"html,body{overflow:hidden;height:100%;background:var(--color-bg)}"}</style>
      <main>
        <MotionEntry />
      </main>
    </>
  );
}
