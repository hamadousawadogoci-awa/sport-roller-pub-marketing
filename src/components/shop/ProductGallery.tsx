"use client";
// Galerie de la fiche produit : grande image + vignettes (boutons accessibles).
import { useState } from "react";
import ProductImage from "./ProductImage";

export default function ProductGallery({ images, name, slug }: { images: readonly string[]; name: string; slug: string }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <ProductImage src={images[i]} slug={slug} alt={name} className="aspect-square w-full rounded-2xl border border-white/10" />
      {images.length > 1 ? (
        <ul className="mt-3 flex gap-2 overflow-x-auto">
          {images.map((src, idx) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setI(idx)}
                aria-label={`Voir la photo ${idx + 1}`}
                aria-current={idx === i}
                className={`block size-16 overflow-hidden rounded-lg border ${idx === i ? "border-neon" : "border-white/15"}`}
              >
                <ProductImage src={src} slug={slug} alt="" className="size-full" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
