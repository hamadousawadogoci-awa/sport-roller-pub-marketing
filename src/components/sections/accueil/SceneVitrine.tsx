// Scène 7 — LA VITRINE. Balisage rendu côté serveur : titre, paragraphe, 4 tuiles de la boutique (liens vers
// /boutique, mention « Bientôt en ligne » : aucune photo produit n'existe encore) et bouton. Le roller (3D en
// différé, repli SVG) est décoratif : aria-hidden.
// Ordinateur : conteneur de 200svh avec scène sticky (le roller tourne). Mobile, écran bas, mouvement réduit ou
// sans JavaScript : pas d'épinglage, roller SVG fixe ou 3D qui tourne au défilement, tuiles 2 x 2 dessous.
import VitrineAnimator from "./VitrineAnimator";
import ShopPictogram, { type ShopCategory } from "./ShopPictogram";
import Button from "@/components/ui/Button";
import SceneFallback from "@/components/three/SceneFallback";
import ThreeSlot from "@/components/three/ThreeSlot";
import Link from "next/link";

const CATEGORIES: { category: ShopCategory; label: string }[] = [
  { category: "rollers", label: "Rollers" },
  { category: "protections", label: "Protections" },
  { category: "casques", label: "Casques" },
  { category: "roues", label: "Roues & pièces" },
];

export default function SceneVitrine() {
  return (
    <VitrineAnimator>
      <div data-anim="track" className="md:h-[200svh] short:h-auto calm:h-auto">
        <div className="relative flex items-center overflow-clip py-12 md:sticky md:top-0 md:h-svh md:py-0 short:static short:h-auto short:py-10 calm:static calm:h-auto calm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_50%_at_50%_45%,var(--glow-neon-soft),transparent)]"
          />

          <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-2 md:items-center md:gap-x-10 md:gap-y-5">
            <div className="md:col-start-1 md:row-start-1 md:self-end">
              <h2 id="titre-vitrine" data-reveal="title" className="text-[2.125rem] leading-none text-text sm:text-5xl md:text-6xl">
                La boutique : <span className="text-neon">équipez-vous</span>
              </h2>
              <p data-anim="reveal" className="mt-3 max-w-xl text-sm leading-relaxed text-text md:text-base">
                Rollers, protections, casques, roues et pièces : tout l&apos;équipement du rouleur au même endroit. Les
                produits arrivent bientôt.
              </p>
            </div>

            {/* Roller : carré de 80 vw sur mobile, décor (la 3D ne capte aucun clic) */}
            <div
              aria-hidden="true"
              className="pointer-events-none relative mx-auto size-[80vw] max-h-[26rem] max-w-[26rem] md:col-start-2 md:row-span-2 md:row-start-1 md:size-[min(32rem,68svh,42vw)] md:max-h-none md:max-w-none md:justify-self-center"
            >
              <div className="absolute -inset-[14%] bg-[radial-gradient(closest-side,var(--glow-neon),transparent)] opacity-40" />
              <div className="relative size-full">
                <ThreeSlot scene="roller" fallback={<SceneFallback variant="roller" />} driverSelector='[data-anim="roller-driver"]' />
              </div>
            </div>

            <div className="md:col-start-1 md:row-start-2 md:self-start">
              <h3 className="sr-only">Rubriques de la boutique</h3>
              <ul className="grid grid-cols-2 gap-3 md:w-[clamp(14rem,calc(100svh-24rem),22rem)]">
                {CATEGORIES.map(({ category, label }) => (
                  <li key={category} data-anim="reveal">
                    <Link
                      href="/boutique"
                      className="flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border border-asphalt-edge bg-surface p-2 text-center transition-colors hover:border-neon"
                    >
                      <ShopPictogram category={category} />
                      <span className="text-sm font-semibold text-text md:text-base">{label}</span>
                      <span className="text-xs text-muted">Bientôt en ligne</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div data-anim="reveal" className="mt-4 flex flex-col gap-3 sm:flex-row">
                <Button href="/boutique" size="lg">
                  Voir la boutique
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </VitrineAnimator>
  );
}
