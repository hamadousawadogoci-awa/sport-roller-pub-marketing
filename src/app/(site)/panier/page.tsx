// Panier : lignes repricées par le serveur, puis commande (paiement en ligne : étape 8).
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import CartView from "@/components/shop/CartView";
import { communes } from "@/content/communes";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "Mon panier",
  robots: { index: false },
  alternates: { canonical: "/panier" },
};

export default function Page() {
  return (
    <Container theme="light" as="main" className="py-10">
      <RevealTitle as="h1" hero className="font-display text-4xl tracking-wide sm:text-5xl">Mon panier</RevealTitle>
      <div className="mt-8">
        <CartView zones={communes.map((c) => ({ value: c.slug, label: c.name }))} />
      </div>
    </Container>
  );
}
