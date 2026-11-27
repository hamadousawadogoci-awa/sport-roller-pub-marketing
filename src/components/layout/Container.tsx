// Conteneur centré des pages (largeur max 80 rem, marges latérales). Sorti du layout pour permettre
// aux scènes de l'accueil d'occuper toute la largeur. `flush` retire la marge haute par défaut.
type ContainerProps = {
  as?: "div" | "main" | "section";
  flush?: boolean;
  className?: string;
  children: React.ReactNode;
};

export default function Container({ as: Tag = "div", flush = false, className = "", children }: ContainerProps) {
  return (
    <Tag className={`mx-auto w-full max-w-7xl px-4 sm:px-6 ${flush ? "" : "pt-8"} ${className}`.trim()}>
      {children}
    </Tag>
  );
}
