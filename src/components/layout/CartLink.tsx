"use client";
// Lien panier de l'en-tête avec pastille du nombre d'articles (lu dans le navigateur).
import Link from "next/link";
import { useCart } from "@/components/shop/cart-store";

export default function CartLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  const { count } = useCart();
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `${label} (${count} article${count > 1 ? "s" : ""})` : label}
      className="relative inline-flex size-11 items-center justify-center rounded-full text-text transition-colors hover:text-neon"
    >
      {children}
      {count > 0 ? (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-neon px-1 text-center text-xs font-bold leading-5 text-bg">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
