"use client";

// Lit ?record=1 (mode enregistrement) ; useSearchParams exige un <Suspense>.
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import MotionPlayer from "./MotionPlayer";

function MotionWithParams() {
  const record = useSearchParams().get("record") === "1";
  return <MotionPlayer record={record} />;
}

export default function MotionEntry() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <MotionWithParams />
    </Suspense>
  );
}
