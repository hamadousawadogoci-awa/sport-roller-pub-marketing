// Logo de l'en-tête et du pied de page. Le logo fourni a un fond blanc :
// il est présenté dans un cartouche blanc arrondi pour rester propre sur fond noir.
import Image from "next/image";
import Link from "next/link";
import logoHeader from "../../../public/media/optimise/logo-header.png";

type LogoProps = { preload?: boolean; className?: string; neonOutline?: boolean };

// `neonOutline` ajoute un contour SVG décoratif (invisible au repos) que l'intro de l'accueil dessine (DrawSVG).
export default function Logo({ preload = false, className = "", neonOutline = false }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="SPORT ROLLER PUB MARKETING — accueil"
      className={`relative inline-flex shrink-0 rounded-lg bg-white px-2 py-1 ${className}`}
    >
      <Image src={logoHeader} alt="Rollers Sport Pub Marketing" preload={preload} className="h-9 w-auto sm:h-10" sizes="120px" />
      {neonOutline && (
        <svg
          aria-hidden="true"
          data-logo-outline
          className="pointer-events-none absolute -left-1 -top-1 h-[calc(100%+8px)] w-[calc(100%+8px)] overflow-visible text-neon opacity-0 [filter:drop-shadow(0_0_5px_var(--glow-neon))]"
          fill="none"
        >
          <rect data-logo-outline-rect x="1" y="1" width="0" height="0" rx="12" stroke="currentColor" strokeWidth="2" />
        </svg>
      )}
    </Link>
  );
}
