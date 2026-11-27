"use client";

// Menu mobile plein écran (sous 1024 px) : ouverture par le bouton ☰, fermeture par ✕,
// la touche Échap ou un clic sur un lien. Bloque le défilement de la page quand il est ouvert.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { accountLinks, mainNav } from "@/content/navigation";
import Button from "@/components/ui/Button";

export default function MobileMenu() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Ferme le menu à chaque changement de page
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="menu-mobile"
        aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
        onClick={() => setOpen((v) => !v)}
        className="relative z-50 inline-flex size-11 items-center justify-center rounded-full text-text hover:text-neon"
      >
        <span aria-hidden="true" className="relative block h-4 w-6">
          <span className={`absolute left-0 block h-0.5 w-6 bg-current transition-transform duration-200 ${open ? "top-[7px] rotate-45" : "top-0"}`} />
          <span className={`absolute left-0 top-[7px] block h-0.5 w-6 bg-current transition-opacity duration-200 ${open ? "opacity-0" : ""}`} />
          <span className={`absolute left-0 block h-0.5 w-6 bg-current transition-transform duration-200 ${open ? "top-[7px] -rotate-45" : "top-[14px]"}`} />
        </span>
      </button>

      <div
        id="menu-mobile"
        hidden={!open}
        className="fixed inset-x-0 top-16 bottom-0 z-40 h-[calc(100dvh-4rem)] overflow-y-auto bg-bg px-4 pb-10 pt-6"
      >
        <nav aria-label="Navigation mobile">
          <ul className="flex flex-col">
            {mainNav.map((link) => (
              <li key={link.href} className="border-b border-white/10">
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block py-4 font-display text-4xl tracking-wide text-text hover:text-neon"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-8 flex flex-col gap-3">
          <Button href={accountLinks.quote.href} size="lg" onClick={() => setOpen(false)}>
            {accountLinks.quote.label}
          </Button>
          <Button href={accountLinks.login.href} variant="outline" size="lg" onClick={() => setOpen(false)}>
            {accountLinks.login.label}
          </Button>
        </div>
      </div>
    </div>
  );
}
