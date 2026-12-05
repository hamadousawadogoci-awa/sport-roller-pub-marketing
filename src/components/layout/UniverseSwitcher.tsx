// Choix entre les deux univers de l'entreprise.
//  - variant "cards"   : deux grandes cartes (par défaut)
//  - variant "compact" : double bouton de la scène 1 de l'accueil, visible sans défiler à 360 px
import Link from "next/link";
import Button from "@/components/ui/Button";

const universes = [
  {
    href: "/pub",
    kicker: "Univers 1",
    title: "Sport Roller Pub",
    text: "Street marketing, flyers, activation de marque, parades, hôtesses et collecte de données.",
    cta: "Voir les prestations",
    compactCta: "Visibilité pour ma marque",
  },
  {
    href: "/roller",
    kicker: "Univers 2",
    title: "Roller Training & Shop",
    text: "Cours de roller à domicile, individuels ou collectifs, et boutique d'équipements.",
    cta: "Cours et boutique",
    compactCta: "Cours & boutique roller",
  },
];

export default function UniverseSwitcher({ variant = "cards" }: { variant?: "cards" | "compact" }) {
  if (variant === "compact") {
    return (
      <nav aria-label="Choisir un univers" className="flex flex-col gap-3 sm:flex-row">
        {universes.map((u, index) => (
          <Button
            key={u.href}
            href={u.href}
            size="lg"
            variant={index === 0 ? "primary" : "outline"}
            className="w-full sm:w-auto"
          >
            {u.compactCta}
            <span aria-hidden="true">→</span>
          </Button>
        ))}
      </nav>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {universes.map((u) => (
        <Link
          key={u.href}
          href={u.href}
          data-reveal="card"
          className="group relative flex min-h-56 flex-col justify-end overflow-hidden rounded-2xl border border-white/10 bg-surface p-6 transition-[border-color,box-shadow] duration-300 hover:border-neon hover:shadow-neon sm:p-8"
        >
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-neon">{u.kicker}</span>
          <h2 className="mt-2 text-4xl text-text sm:text-5xl">{u.title}</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">{u.text}</p>
          <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-neon">
            {u.cta}
            <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1">→</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
