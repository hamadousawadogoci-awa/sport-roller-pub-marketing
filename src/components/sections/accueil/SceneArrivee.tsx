// Scène 8 — L'ARRIVÉE. Rendu serveur : titre, paragraphe et trois liens. Décor (damier, rolleur, flash, flyers) en aria-hidden.
// Sans JS ou en mouvement réduit : damier fixe, rolleur au centre, ni flash ni gerbe.
import ArriveeAnimator from "./ArriveeAnimator";
import RollerSkater from "./RollerSkater";
import Button from "@/components/ui/Button";
import Link from "next/link";

const BURST = Array.from({ length: 8 });

export default function SceneArrivee() {
  return (
    <ArriveeAnimator>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_30%,var(--glow-neon-soft),transparent)]"
      />
      {/* Piste : damier néon + rolleur */}
      <div aria-hidden="true" className="relative h-40 overflow-clip md:h-52">
        <div data-anim="line" className="absolute inset-y-0 left-1/2 w-10 -translate-x-1/2 border-x-2 border-neon [background:repeating-conic-gradient(var(--color-neon)_0_25%,var(--color-bg)_0_50%)_0_0/20px_20px] shadow-neon md:w-14" />
        <div data-anim="skater" className="absolute bottom-3 left-1/2 w-36 -translate-x-1/2 md:w-52">
          <RollerSkater className="h-auto w-full" />
        </div>
        {/* Gerbe de flyers, au niveau de la ligne */}
        <div className="absolute left-1/2 top-1/2">
          {BURST.map((_, i) => (
            <span key={i} data-anim="burst" className="absolute h-6 w-4 rounded-sm bg-neon opacity-0" />
          ))}
        </div>
        <div data-anim="flash" className="absolute inset-0 bg-text opacity-0" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pb-16 pt-6 text-center sm:px-6 md:pb-24">
        <h2 id="titre-arrivee" data-reveal="title" className="text-5xl leading-none text-text sm:text-7xl md:text-8xl">
          Prenez <span className="text-neon">le départ</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-text md:text-base">
          Une campagne à lancer, un cours à réserver ou du matériel à choisir : la course commence ici.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button href="/pub/devis" size="lg" className="w-full sm:w-auto">Demander un devis</Button>
          <Button href="/roller/reservation" variant="outline" size="lg" className="w-full sm:w-auto">Réserver un cours</Button>
        </div>
        <Link href="/boutique" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-text underline-offset-4 hover:text-neon hover:underline">
          Voir la boutique
        </Link>
      </div>
    </ArriveeAnimator>
  );
}
