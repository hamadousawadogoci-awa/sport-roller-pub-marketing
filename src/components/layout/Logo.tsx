// Logo de l'en-tête et du pied de page. Le logo fourni a un fond blanc :
// il est présenté dans un cartouche blanc arrondi pour rester propre sur fond noir.
import Image from "next/image";
import Link from "next/link";
import logoHeader from "../../../public/media/optimise/logo-header.png";

type LogoProps = { preload?: boolean; className?: string };

export default function Logo({ preload = false, className = "" }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="SPORT ROLLER PUB MARKETING — accueil"
      className={`relative inline-flex shrink-0 rounded-lg bg-white px-2 py-1 ${className}`}
    >
      <Image src={logoHeader} alt="Rollers Sport Pub Marketing" preload={preload} className="h-9 w-auto sm:h-10" sizes="120px" />
    </Link>
  );
}
