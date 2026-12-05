// Carte produit du catalogue : photo, nom, « à partir de » prix, mention de rupture.
import Link from "next/link";
import { formatFCFA } from "@/lib/format";
import type { ShopProduct } from "@/lib/shop/types";
import ProductImage from "./ProductImage";

export default function ProductCard({ product }: { product: ShopProduct }) {
  const soldOut = product.variants.every((v) => v.available <= 0);
  const from = product.priceIsFrom || new Set(product.variants.map((v) => v.price)).size > 1;
  return (
    <Link
      href={`/boutique/${product.slug}`}
      className="group block overflow-hidden rounded-2xl border border-white/10 bg-surface transition-colors hover:border-neon"
    >
      <ProductImage src={product.images[0]} slug={product.slug} alt={product.name} className="aspect-square w-full" />
      <div className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted">{product.category}</p>
        <h3 className="mt-1 font-semibold group-hover:text-neon">{product.name}</h3>
        <p className="mt-2 font-semibold">
          {from ? "À partir de " : ""}
          {formatFCFA(product.priceFrom)}
        </p>
        {soldOut ? <p className="mt-1 text-sm font-semibold text-red-300">Rupture de stock</p> : null}
      </div>
    </Link>
  );
}
