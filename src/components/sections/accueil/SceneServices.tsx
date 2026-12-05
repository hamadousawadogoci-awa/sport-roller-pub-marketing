// Scène 3 — LA PLUIE DE FLYERS. Balisage rendu côté serveur : titre, paragraphe et prestations (ServicesGrid : carrousel 3D + grille de liens de repli)
// sont du vrai HTML, complet et navigable sans JavaScript. FlyerRain (client) crée les flyers décoratifs
// (clones aria-hidden) dans le calque `flyers` et ne masque les cartes que juste avant la pluie.
// Conteneur de hauteur fixe (200 svh) + scène sticky : charger l'animation plus tard ne décale rien.
import FlyerRain from "./FlyerRain";
import ServicesGrid from "@/components/sections/ServicesGrid";

export default function SceneServices() {
  return (
    <FlyerRain>
      <div
        data-anim="stage"
        className="sticky top-0 h-svh overflow-clip short:static short:h-auto short:pb-12 calm:static calm:h-auto calm:pb-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_50%_100%,var(--glow-neon-soft),transparent)]"
        />

        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col px-4 pt-[4.75rem] sm:px-6 md:pt-24 short:h-auto short:pt-10 calm:h-auto calm:pt-16">
          <h2 id="titre-services" data-reveal="title" className="text-[2.125rem] leading-none text-text sm:text-5xl md:text-6xl">
            Nos prestations <span className="text-neon">terrain</span>
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-text max-md:[@media(max-height:760px)]:sr-only md:mt-3 md:text-base">
            Flyers, street marketing, activation de marque : des équipes en roller au contact de vos clients, partout en
            Côte d&apos;Ivoire.
          </p>
          <ServicesGrid className="mt-4 md:mt-8" />
        </div>

        {/* Flyers de la pluie : créés par JavaScript, purement décoratifs */}
        <div
          aria-hidden="true"
          data-anim="flyers"
          className="pointer-events-none absolute inset-0 z-20 calm:hidden"
        />
      </div>
    </FlyerRain>
  );
}
