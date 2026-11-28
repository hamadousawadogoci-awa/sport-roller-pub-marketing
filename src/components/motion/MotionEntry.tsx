"use client";

// Lit ?record=1 (mode enregistrement) ; useSearchParams exige un <Suspense>.
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import MotionPlayer from "./MotionPlayer";

function MotionWithParams() {
  const params = useSearchParams();
  // ?render=1 : export image par image (scripts/motion-export) — vidéo masquée, timeline pilotée de l'extérieur
  const render = params.get("render") === "1";
  const record = render || params.get("record") === "1";
  return <MotionPlayer record={record} render={render} />;
}

export default function MotionEntry() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <MotionWithParams />
    </Suspense>
  );
}
