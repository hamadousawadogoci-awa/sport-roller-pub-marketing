// Injecte un bloc de données structurées JSON-LD (rendu serveur, lisible par Google).
export default function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // Le JSON est généré par le code (aucune saisie utilisateur) ; "<" échappé par précaution.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
