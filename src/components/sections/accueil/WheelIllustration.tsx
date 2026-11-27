// Roue de roller (décor, aria-hidden). Trois calques empilés pour que l'intro, la rotation et la sortie
// au défilement n'animent jamais le même élément : slide > intro > spin (le calque spin est dans SceneFallback).
// Le canvas 3D, quand il est actif, vit dans le même calque « intro » : il suit donc l'élan et la sortie à droite.
import SceneFallback from "@/components/three/SceneFallback";
import ThreeSlot from "@/components/three/ThreeSlot";

export default function WheelIllustration() {
  return (
    <div
      aria-hidden="true"
      data-anim="wheel-slide"
      className="pointer-events-none relative mx-auto mt-10 size-[70vw] max-h-80 max-w-80 lg:absolute lg:right-6 lg:top-1/2 lg:-mt-64 lg:size-[32rem] lg:max-h-none lg:max-w-none"
    >
      {/* Lueur statique derrière la roue */}
      <div className="absolute -inset-[18%] bg-[radial-gradient(closest-side,var(--glow-neon),transparent)] opacity-60" />

      <div data-anim="wheel-intro" className="relative size-full">
        {/* Traînée lumineuse, visible seulement pendant l'élan */}
        <div
          data-anim="trail"
          className="absolute right-1/2 top-1/2 h-1.5 w-[90%] origin-right -translate-y-1/2 rounded-full bg-gradient-to-l from-neon to-transparent opacity-0"
        />
        {/* Roue 3D en différé (niveau full) ; le SVG de SceneFallback reste affiché tant qu'elle n'est pas prête */}
        <ThreeSlot scene="wheel" fallback={<SceneFallback variant="roue" />} driverSelector='[data-anim="wheel-spin"]' />
      </div>
    </div>
  );
}
