// Barre du haut des espaces privés (compte client, administration) : logo, nom, déconnexion.
import Link from "next/link";
import Logo from "@/components/layout/Logo";
import { signOutAction } from "@/server/auth";

type Props = { title: string; name: string; links: { href: string; label: string }[] };

export default function PrivateBar({ title, name, links }: Props) {
  return (
    <header className="border-b border-white/10 bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Logo />
        <span className="font-display text-xl tracking-wide text-neon">{title}</span>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden max-w-40 truncate text-sm text-muted sm:inline">{name}</span>
          <form action={signOutAction}>
            <button
              type="submit"
              className="min-h-11 rounded-full border border-white/20 px-4 text-sm font-semibold hover:border-neon hover:text-neon"
            >
              Se déconnecter
            </button>
          </form>
        </div>
        {links.length > 0 && (
          <nav aria-label={title} className="-mx-1 flex w-full gap-1 overflow-x-auto pb-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm text-muted hover:text-neon"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
