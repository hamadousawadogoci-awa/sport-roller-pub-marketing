// Pictogrammes des prestations (décoratifs, hérités de la couleur du texte). Servent sur mobile (cartes sans photo)
// et à la place d'une photo manquante (parade-camions, hôtesses).
const PATHS: Record<string, React.ReactNode> = {
  "distribution-flyers": (
    <>
      <path d="M6 3h9l3 3v15H6z" />
      <path d="M9 10h6M9 14h6M9 18h4" />
    </>
  ),
  "street-marketing": (
    <>
      <path d="M3 10v4h3l7 4V6L6 10z" />
      <path d="M16 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  "activation-marque": <path d="M12 3l2.4 5.6L20 10l-4.4 3.8L17 20l-5-3-5 3 1.4-6.2L4 10l5.6-1.4z" />,
  sensibilisation: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.01" />
    </>
  ),
  "parade-camions": (
    <>
      <path d="M2 6h11v10H2zM13 9h4l3 3v4h-7" />
      <circle cx="6.5" cy="17.5" r="1.8" />
      <circle cx="16.5" cy="17.5" r="1.8" />
    </>
  ),
  hotesses: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-4 3-6 7-6s7 2 7 6" />
    </>
  ),
  "collecte-donnees": (
    <>
      <path d="M8 4h8v3H8z" />
      <path d="M6 5.5H5v15h14v-15h-1" />
      <path d="M9 12h6M9 16h6" />
    </>
  ),
};

export default function ServiceIcon({ slug, className = "" }: { slug: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {PATHS[slug] ?? <circle cx="12" cy="12" r="8" />}
    </svg>
  );
}
