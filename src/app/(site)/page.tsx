// Accueil immersif. Pour l'instant : scène 1 (la ligne de départ), scène 2 (la glisse), scène 3 (la pluie de flyers) puis les deux cartes
// d'univers en attendant les scènes suivantes. UniverseBar : barre de piste persistante (scènes 2 à 7).
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import { ImmersionProvider } from "@/components/layout/ImmersionProvider";
import UniverseBar from "@/components/layout/UniverseBar";
import UniverseSwitcher from "@/components/layout/UniverseSwitcher";
import PresentationVideo from "@/components/sections/PresentationVideo";
import SceneArrivee from "@/components/sections/accueil/SceneArrivee";
import SceneDepart from "@/components/sections/accueil/SceneDepart";
import Ouverture from "@/components/sections/accueil/ouverture/Ouverture";
import SceneGlisse from "@/components/sections/accueil/SceneGlisse";
import SceneCours from "@/components/sections/accueil/SceneCours";
import SceneScore from "@/components/sections/accueil/SceneScore";
import SceneServices from "@/components/sections/accueil/SceneServices";
import SceneTournee from "@/components/sections/accueil/SceneTournee";
import SceneVitrine from "@/components/sections/accueil/SceneVitrine";

// Prestations et formules lues en base : page régénérée au plus toutes les minutes.
export const revalidate = 60;

export const metadata: Metadata = {
  // `absolute` : ne pas appliquer le gabarit « %s | SPORT ROLLER PUB MARKETING » du layout racine
  title: { absolute: "Street marketing, flyers & cours de roller à Abidjan | Sport Roller Pub Marketing" },
  description:
    "SPORT ROLLER PUB MARKETING : distribution de flyers, street marketing, publicité terrain et activation de marque partout à Abidjan et en Côte d'Ivoire. Cours de roller à domicile et en groupe.",
};

export default function Page() {
  return (
    <main>
      <Ouverture />
      <ImmersionProvider>
        <SceneDepart />
        {/* Vidéo de présentation (export de /motion) : chargée seulement au clic */}
        <PresentationVideo />
        <SceneGlisse />
        <SceneServices />
        <SceneTournee />
        <SceneScore />
        <SceneCours />
        <SceneVitrine />
        <SceneArrivee />
        <UniverseBar />
      </ImmersionProvider>

      {/* Cartes des deux univers, en attendant les scènes suivantes */}
      <Container as="section" flush className="space-y-6 pb-4 pt-6 sm:pt-10">
        <UniverseSwitcher />
      </Container>
    </main>
  );
}
