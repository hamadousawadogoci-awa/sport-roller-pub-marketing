// Enregistrement unique des plugins GSAP. Toujours importer gsap, ScrollTrigger et useGSAP d'ici.
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);
if (typeof window !== "undefined") {
  // Évite les sauts de mise en page quand la barre d'adresse mobile apparaît ou disparaît
  ScrollTrigger.config({ ignoreMobileResize: true });
}

export { gsap, ScrollTrigger, useGSAP };

// SplitText et DrawSVG ne servent qu'à l'intro (jouée une fois par session) :
// ils sont chargés à la demande pour ne pas alourdir le JS initial.
let introPlugins: Promise<{ SplitText: typeof import("gsap/SplitText").SplitText }> | null = null;

export function loadIntroPlugins() {
  introPlugins ??= Promise.all([import("gsap/SplitText"), import("gsap/DrawSVGPlugin")]).then(
    ([{ SplitText }, { DrawSVGPlugin }]) => {
      gsap.registerPlugin(SplitText, DrawSVGPlugin);
      return { SplitText };
    },
  );
  return introPlugins;
}
