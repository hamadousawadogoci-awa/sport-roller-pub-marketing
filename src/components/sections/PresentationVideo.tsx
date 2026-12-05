// Vidéo de présentation, entre le hero et la section suivante : une carte qui défile avec la page, à côté de
// son titre, de son texte et d'un bouton. Aucun épinglage. Le texte est rendu par le serveur.
import Container from "@/components/layout/Container";
import Button from "@/components/ui/Button";
import { presentationVideo } from "@/content/presentation-video";
import VideoCard from "./video/VideoCard";
import "./video/video.css";

export default function PresentationVideo() {
  return (
    <Container as="section" flush reveal={false} className="py-12 sm:py-16">
      <div className="grid items-center gap-6 lg:grid-cols-[7fr_5fr] lg:gap-12">
        <h2
          data-reveal="title"
          className="font-display text-3xl uppercase text-text sm:text-5xl lg:col-start-2 lg:row-start-1 lg:self-end"
        >
          {presentationVideo.title}
        </h2>
        <div data-reveal="card" className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <VideoCard />
        </div>
        <div className="lg:col-start-2 lg:row-start-2 lg:self-start">
          <p className="max-w-md leading-relaxed text-muted">{presentationVideo.text}</p>
          <div className="mt-5">
            <Button href="/pub/devis" size="lg" className="w-full sm:w-auto">
              Demander un devis
            </Button>
          </div>
        </div>
      </div>
    </Container>
  );
}
