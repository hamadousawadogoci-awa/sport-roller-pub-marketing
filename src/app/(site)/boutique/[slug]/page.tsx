// Fiche produit : galerie, variantes, stock, ajout au panier. Lue en base à chaque demande (stock à jour).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/layout/Container";
import JsonLd from "@/components/layout/JsonLd";
import ProductGallery from "@/components/shop/ProductGallery";
import VariantSelector from "@/components/shop/VariantSelector";
import { getProductBySlug } from "@/server/products";
import { RevealTitle } from "@/components/ui/Reveal";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Produit introuvable", robots: { index: false } };
  return {
    title: `${p.name} | Boutique roller Abidjan`,
    description: p.description.slice(0, 155),
    alternates: { canonical: `/boutique/${p.slug}` },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) notFound();

  return (
    <Container theme="light" as="main" className="py-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: p.name,
          description: p.description,
          category: p.category,
          ...(p.images.length ? { image: p.images } : {}),
          offers: p.priceIsFrom
            ? { "@type": "AggregateOffer", lowPrice: p.priceFrom, priceCurrency: "XOF", offerCount: p.variants.length }
            : p.variants.map((v) => ({
            "@type": "Offer",
            sku: v.sku,
            price: v.price,
            priceCurrency: "XOF",
            availability: v.available > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          })),
        }}
      />
      <nav aria-label="Fil d'Ariane" className="mb-4 text-sm text-muted">
        <Link href="/boutique" className="hover:text-neon">Boutique</Link> / {p.name}
      </nav>
      <div className="grid gap-8 md:grid-cols-2">
        <ProductGallery images={p.images} name={p.name} slug={p.slug} />
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">{p.category}</p>
          <RevealTitle as="h1" hero className="mt-1 font-display text-4xl tracking-wide sm:text-5xl">{p.name}</RevealTitle>
          <p className="mt-4 whitespace-pre-line text-muted">{p.description}</p>
          <div className="mt-6">
            <VariantSelector variants={p.variants} priceIsFrom={p.priceIsFrom} />
          </div>
        </div>
      </div>
    </Container>
  );
}
