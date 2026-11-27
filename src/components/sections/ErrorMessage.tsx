"use client";
// Contenu de la page d'erreur. Le détail technique n'est jamais affiché.
import { useEffect } from "react";
import StatusMessage from "@/components/sections/StatusMessage";
import Button from "@/components/ui/Button";

export type ErrorPageProps = { error: unknown; retry: () => void };

export default function ErrorMessage({ error, retry }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusMessage
      eyebrow="Erreur"
      title="Coup de frein imprévu"
      text="Un problème est survenu pendant l'affichage de cette page. Réessayez dans un instant."
    >
      <Button size="lg" onClick={() => retry()}>
        Réessayer
      </Button>
      <Button href="/" size="lg" variant="outline">
        Retour à l&apos;accueil
      </Button>
    </StatusMessage>
  );
}
