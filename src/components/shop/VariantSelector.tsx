"use client";
// Choix de la variante (taille / couleur), quantité, ajout au panier. Les prix affichés viennent du serveur ;
// le serveur les relit à la commande. Variante en rupture = bouton désactivé (CLAUDE.md §7 règle 6).
import Link from "next/link";
import { useState } from "react";
import Button from "@/components/ui/Button";
import { formatFCFA } from "@/lib/format";
import type { ShopVariant } from "@/lib/shop/types";
import { useCart } from "./cart-store";

function label(v: ShopVariant) {
  return [v.size, v.color].filter(Boolean).join(" · ") || "Standard";
}

export default function VariantSelector({ variants, priceIsFrom = false }: { variants: readonly ShopVariant[]; priceIsFrom?: boolean }) {
  const firstAvailable = variants.find((v) => v.available > 0) ?? variants[0];
  const [id, setId] = useState(firstAvailable?.id ?? "");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const cart = useCart();
  const v = variants.find((x) => x.id === id);
  if (!v) return null;
  const soldOut = v.available <= 0;
  const max = Math.max(1, Math.min(v.available, 20));

  return (
    <div className="space-y-5">
      <p className="text-2xl font-semibold">{priceIsFrom ? "À partir de " : ""}{formatFCFA(v.price)}</p>
      {priceIsFrom ? <p className="text-sm text-muted">Prix final confirmé par l&apos;équipe avant paiement (il dépend du modèle).</p> : null}
      {variants.length > 1 ? (
        <fieldset>
          <legend className="text-sm font-semibold">Taille / couleur</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {variants.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-pressed={x.id === id}
                onClick={() => {
                  setId(x.id);
                  setQty(1);
                  setAdded(false);
                }}
                className={`min-h-11 rounded-full border px-4 text-sm ${
                  x.id === id ? "border-neon bg-neon/10 text-neon" : "border-white/20"
                } ${x.available <= 0 ? "line-through opacity-60" : ""}`}
              >
                {label(x)}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
      <p className={`text-sm font-semibold ${soldOut ? "text-red-300" : v.available <= 3 ? "text-amber-300" : "text-neon-soft"}`}>
        {soldOut ? "Rupture de stock" : v.available <= 3 ? `Plus que ${v.available} en stock` : "En stock"}
      </p>
      {!soldOut ? (
        <div className="flex items-center gap-3">
          <label htmlFor="qty" className="text-sm font-semibold">Quantité</label>
          <input
            id="qty"
            type="number"
            min={1}
            max={max}
            value={qty}
            inputMode="numeric"
            onChange={(e) => setQty(Math.min(max, Math.max(1, Math.floor(Number(e.target.value)) || 1)))}
            className="min-h-11 w-24 rounded-xl border border-white/15 bg-surface px-3 text-text focus:border-neon"
          />
        </div>
      ) : null}
      <Button
        type="button"
        size="lg"
        disabled={soldOut}
        onClick={() => {
          cart.add(v.id, qty);
          setAdded(true);
        }}
        className="w-full sm:w-auto"
      >
        {soldOut ? "Indisponible" : "Ajouter au panier"}
      </Button>
      <p aria-live="polite" className="min-h-5 text-sm text-neon-soft">
        {added ? (
          <>
            Ajouté au panier.{" "}
            <Link href="/panier" className="underline">
              Voir le panier
            </Link>
          </>
        ) : null}
      </p>
    </div>
  );
}
