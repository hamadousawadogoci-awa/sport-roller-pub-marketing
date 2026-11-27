"use client";

// Éclairage commun des scènes : ambiante faible, deux points verts, contre-jour néon.
// Couleurs lues dans la charte (variables CSS), pas de valeur en dur.
import { useMemo } from "react";
import { readCharteColors } from "./charte-colors";

export default function NeonLights() {
  const colors = useMemo(() => readCharteColors(), []);
  return (
    <>
      <ambientLight color={colors.text} intensity={0.35} />
      <pointLight color={colors.neon} position={[-2.4, 1.8, 2.8]} intensity={22} decay={2} />
      <pointLight color={colors.neonSoft} position={[2.6, -1.6, 2.4]} intensity={14} decay={2} />
      <directionalLight color={colors.neon} position={[1.2, 1.4, -3]} intensity={2.2} />
    </>
  );
}
