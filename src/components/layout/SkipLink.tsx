// Lien « Aller au contenu » : visible seulement au clavier. La page doit porter un élément id="contenu".
export default function SkipLink() {
  return (
    <a
      href="#contenu"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-neon focus:px-4 focus:py-2 focus:text-bg"
    >
      Aller au contenu
    </a>
  );
}
