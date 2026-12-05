// Boutique : catalogue lu en base (produits ajoutés par l'administration). Filtre par catégorie via ?categorie=.
import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import ProductCard from "@/components/shop/ProductCard";
import ShopParticles from "@/components/shop/ShopParticles";
import { whatsappHref } from "@/content/contact";
import { listCategories, listProducts } from "@/server/products";

export const metadata: Metadata = {
  title: "Boutique de rollers, skate et trottinettes à Abidjan",
  description:
    "Rollers, protections, packs, skateboards, trottinettes et accessoires : la boutique de SPORT ROLLER PUB MARKETING à Abidjan. Retrait à Cocody ou livraison.",
  alternates: { canonical: "/boutique" },
};

// Les stocks changent : page rendue à la demande.
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ categorie?: string }> }) {
  const { categorie } = await searchParams;
  const [categories, all] = await Promise.all([listCategories(), listProducts()]);
  const current = categories.includes(categorie ?? "") ? categorie : undefined;
  const products = current ? all.filter((p) => p.category === current) : all;

  return (
    <main data-theme="light">
      <PageHero
        eyebrow="Boutique"
        title="Le matériel pour rouler"
        lead="Rollers, protections, packs, skateboards, trottinettes et accessoires. Retrait à Cocody ou livraison."
        actions={[]}
      />
      <ShopParticles />
      <Container as="section" className="py-10">
        {categories.length > 1 ? (
          <nav aria-label="Catégories" className="mb-6 flex flex-wrap gap-2">
            {[undefined, ...categories].map((c) => (
              <Link
                key={c ?? "all"}
                href={c ? `/boutique?categorie=${encodeURIComponent(c)}` : "/boutique"}
                aria-current={c === current ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm ${c === current ? "border-neon bg-neon/10 text-neon" : "border-white/20"}`}
              >
                {c ?? "Tout"}
              </Link>
            ))}
          </nav>
        ) : null}
        {products.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-surface p-6">
            <p className="font-semibold">Le catalogue est en préparation.</p>
            <p className="mt-2 text-sm text-muted">
              Les premiers articles arrivent bientôt. Pour une demande précise, écrivez-nous sur WhatsApp.
            </p>
            <a
              href={whatsappHref("Bonjour, je cherche du matériel de roller.")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-11 items-center rounded-full border border-neon px-5 text-sm font-semibold text-neon"
            >
              Écrire sur WhatsApp
            </a>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </main>
  );
}
