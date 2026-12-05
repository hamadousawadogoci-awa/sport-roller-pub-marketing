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
