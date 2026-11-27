// Contenu de la page 404.
import StatusMessage from "@/components/sections/StatusMessage";
import Button from "@/components/ui/Button";

export default function NotFoundMessage() {
  return (
    <StatusMessage
      eyebrow="Erreur 404"
      title="Sortie de piste"
      text="Cette page n'existe pas ou n'est plus disponible."
    >
      <Button href="/" size="lg">
        Retour à l&apos;accueil
      </Button>
      <Button href="/contact" size="lg" variant="outline">
        Nous contacter
      </Button>
    </StatusMessage>
  );
}
