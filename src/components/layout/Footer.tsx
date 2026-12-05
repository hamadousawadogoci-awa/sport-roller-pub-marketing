// Pied de page : présentation courte, liens par univers, mentions légales.
// Coordonnées : src/content/contact.ts. Les icônes de réseaux n'apparaissent que si un lien exact est renseigné.
import Link from "next/link";
import { communeHref, communes } from "@/content/communes";
import { emailHref, entreprise, phoneHref, reseaux, whatsappHref } from "@/content/contact";
import { footerNav } from "@/content/navigation";
import Logo from "./Logo";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="ink-dark mt-24 border-t border-white/10 bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="space-y-4">
          <Logo />
          <p className="text-sm leading-relaxed text-muted">
            Publicité terrain, street marketing, cours de roller et équipements à Abidjan, Côte d&apos;Ivoire.
          </p>
          <ul className="space-y-1 text-sm">
            <li><a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-text hover:text-neon">WhatsApp : {entreprise.whatsapp.display}</a></li>
            <li><a href={phoneHref} className="inline-flex min-h-11 items-center text-muted hover:text-neon">{entreprise.phone.display}</a></li>
            <li><a href={emailHref} className="inline-flex min-h-11 items-center break-all text-muted hover:text-neon">{entreprise.email}</a></li>
          </ul>
          {reseaux.some((r) => r.href) && (
            <ul className="flex flex-wrap gap-4 text-sm">
              {reseaux.filter((r) => r.href).map((r) => (
                <li key={r.id}><a href={r.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-muted hover:text-neon">{r.label}</a></li>
              ))}
            </ul>
          )}
        </div>

        {footerNav.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="mb-3 text-xl text-text">{group.title}</h2>
            <ul className="space-y-2">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-muted transition-colors hover:text-neon">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-white/10">
        <nav aria-labelledby="footer-communes" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <h2 id="footer-communes" className="text-xl text-text">
            Nous intervenons à…
          </h2>
          <ul className="mt-2 flex flex-wrap gap-x-5 text-sm">
            {communes.map((commune) => (
              <li key={commune.slug}>
                <Link
                  href={communeHref(commune)}

                  className="inline-flex min-h-11 items-center text-muted transition-colors hover:text-neon"
                >
                  {commune.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-sm text-muted">et partout en Côte d&apos;Ivoire.</p>
        </nav>
      </div>

      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-muted sm:px-6">
          © {year} SPORT ROLLER PUB MARKETING — Abidjan, Côte d&apos;Ivoire
        </p>
      </div>
    </footer>
  );
}
