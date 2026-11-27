// En-tête fixe : logo, navigation principale (ordinateur), accès compte/panier, menu mobile.
import Link from "next/link";
import { accountLinks, mainNav } from "@/content/navigation";
import Button from "@/components/ui/Button";
import Logo from "./Logo";
import CartLink from "./CartLink";
import MobileMenu from "./MobileMenu";

export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo preload neonOutline />

        <nav aria-label="Navigation principale" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {mainNav.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm font-medium text-text transition-colors hover:text-neon">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href={accountLinks.login.href}
            className="hidden text-sm text-muted transition-colors hover:text-neon sm:inline"
          >
            {accountLinks.login.label}
          </Link>
          <CartLink href={accountLinks.cart.href} label={accountLinks.cart.label}>
            <CartIcon />
          </CartLink>
          <div className="hidden md:block">
            <Button href={accountLinks.quote.href} size="sm">
              {accountLinks.quote.label}
            </Button>
          </div>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}

function CartIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.7a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9.5" cy="20" r="1.3" />
      <circle cx="17.5" cy="20" r="1.3" />
    </svg>
  );
}
