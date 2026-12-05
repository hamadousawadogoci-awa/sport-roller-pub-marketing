"use client";
// Panier + commande : les lignes sont repricées par le serveur (priceCart) à chaque affichage ;
// la commande est créée par le serveur (createOrder) qui revérifie prix et stock. Paiement en ligne : PayButton (étape 8).
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import PayButton from "@/components/payment/PayButton";
import Button from "@/components/ui/Button";
import { formatFCFA } from "@/lib/format";
import type { CartIssue, CartLine, CreateOrderResult } from "@/lib/shop/types";
import { createOrder, priceCart } from "@/server/shop-actions";
import { useCart } from "./cart-store";
import ProductImage from "./ProductImage";

type Zone = { value: string; label: string };
type Done = Extract<CreateOrderResult, { ok: true }>;

const field =
  "mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-surface px-4 py-2 text-text placeholder:text-muted focus:border-neon aria-[invalid=true]:border-red-400";

export default function CartView({ zones }: { zones: readonly Zone[] }) {
  const cart = useCart();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [issues, setIssues] = useState<CartIssue[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [mode, setMode] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const startedAt = useRef(0);

  const key = cart.items.map((i) => `${i.variantId}:${i.quantity}`).join(",");

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const reprice = useCallback(async () => {
    if (cart.items.length === 0) {
      setLines([]);
      setIssues([]);
      setSubtotal(0);
      setLoading(false);
      return;
    }
    try {
      const res = await priceCart(cart.items);
      if (!res.ok) {
        setLoadError(res.message ?? "Impossible de charger le panier.");
        return;
      }
      setLoadError("");
      setLines(res.lines);
      setIssues(res.issues);
      setSubtotal(res.subtotal);
      setDeliveryFee(res.deliveryFee);
      // Aligne le panier du navigateur sur ce que le serveur accepte (articles retirés, quantités réduites).
      for (const l of res.lines) if (l.quantity !== cart.items.find((i) => i.variantId === l.variantId)?.quantity) cart.setQuantity(l.variantId, l.quantity);
      for (const i of cart.items) if (!res.lines.some((l) => l.variantId === i.variantId)) cart.remove(i.variantId);
    } catch {
      setLoadError("Connexion impossible. Réessayez dans un instant.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relancé uniquement quand le contenu du panier change
  }, [key]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- récupération des prix côté serveur
    void reprice();
  }, [reprice]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const raw = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, FormDataEntryValue>;
    setPending(true);
    setErrors({});
    setMessage("");
    try {
      const res = await createOrder({
        ...raw,
        items: cart.items,
        fulfillmentMode: mode,
        consentContact: raw.consentContact === "on",
        startedAt: startedAt.current,
      });
      if (res.ok) {
        cart.clear();
        setDone(res);
      } else {
        setErrors(res.errors ?? {});
        setMessage(res.items?.map((i) => i.message).join(" ") || res.message || "");
        if (res.code === "OUT_OF_STOCK") void reprice();
      }
    } catch {
      setMessage("L'enregistrement a échoué. Vérifiez votre connexion et réessayez.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="space-y-4">
        <h2 className="font-display text-3xl tracking-wide">Commande enregistrée</h2>
        <p>
          Référence : <strong className="break-all">{done.reference}</strong>
        </p>
        <dl className="space-y-1 text-sm">
          {done.summary.lines.map((l) => (
            <div key={l.label} className="flex flex-wrap gap-x-2">
              <dt className="text-muted">{l.label} :</dt>
              <dd>{l.value}</dd>
            </div>
          ))}
        </dl>
        {done.onlinePayment ? (
          <PayButton kind="order" reference={done.reference} token={done.payToken} amount={done.totalAmount} />
        ) : (
          <p className="text-sm text-muted">
            {done.priceToConfirm
              ? "Prix final confirmé par l'équipe avant paiement : nous vous contactons pour choisir le modèle."
              : done.deliveryFeePending
              ? "Nous vous contactons pour confirmer votre commande et vous indiquer les frais de livraison avant le paiement."
              : "Le paiement en ligne sera disponible très bientôt. En attendant, nous vous contactons pour confirmer votre commande."}
          </p>
        )}
        <Button href={done.summary.whatsappHref} target="_blank" rel="noopener noreferrer" variant={done.onlinePayment ? "outline" : "primary"}>
          Envoyer aussi par WhatsApp
        </Button>
      </div>
    );
  }

  if (!loading && lines.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-surface p-5">
        <p>Votre panier est vide.</p>
        {issues.map((i) => (
          <p key={i.variantId} className="mt-2 text-sm text-amber-300">{i.message}</p>
        ))}
        <Button href="/boutique" className="mt-4">Voir la boutique</Button>
      </div>
    );
  }

  const delivery = mode === "DELIVERY";
  const toConfirm = lines.some((l) => l.priceIsFrom);
  const total = subtotal + (delivery && deliveryFee ? deliveryFee : 0);
  const err = (k: string) => (errors[k] ? <p id={`${k}-err`} role="alert" className="mt-1 text-sm text-red-400">{errors[k]}</p> : null);
  const aria = (k: string) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `${k}-err` : undefined });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <section aria-label="Articles du panier" aria-busy={loading}>
        {loadError ? <p role="alert" className="mb-3 text-sm text-red-400">{loadError}</p> : null}
        {issues.map((i) => (
          <p key={i.variantId} role="status" className="mb-3 rounded-xl border border-amber-300/40 bg-amber-300/10 p-3 text-sm text-amber-200">{i.message}</p>
        ))}
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.variantId} className="flex gap-3 rounded-2xl border border-white/10 bg-surface p-3">
              <ProductImage src={l.image} slug={l.productSlug} alt={l.productName} className="size-20 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <Link href={`/boutique/${l.productSlug}`} className="font-semibold hover:text-neon">{l.productName}</Link>
                <p className="text-sm text-muted">{[l.size, l.color].filter(Boolean).join(" · ")}</p>
                <p className="mt-1 text-sm">{l.priceIsFrom ? "À partir de " : ""}{formatFCFA(l.unitPrice)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <label className="sr-only" htmlFor={`q-${l.variantId}`}>Quantité de {l.label}</label>
                  <input
                    id={`q-${l.variantId}`}
                    type="number"
                    min={1}
                    max={l.maxQuantity}
                    value={l.quantity}
                    inputMode="numeric"
                    onChange={(e) => cart.setQuantity(l.variantId, Math.min(l.maxQuantity, Math.max(1, Math.floor(Number(e.target.value)) || 1)))}
                    className="min-h-11 w-20 rounded-xl border border-white/15 bg-bg px-3 text-text focus:border-neon"
                  />
                  <button type="button" onClick={() => cart.remove(l.variantId)} className="min-h-11 text-sm text-muted underline hover:text-neon">
                    Retirer
                  </button>
                </div>
              </div>
              <p className="shrink-0 font-semibold">{formatFCFA(l.lineTotal)}</p>
            </li>
          ))}
        </ul>
      </section>

      <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-white/10 bg-surface p-5">
        <h2 className="font-display text-2xl tracking-wide">Commander</h2>
        {message ? <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-300">{message}</p> : null}
        <fieldset>
          <legend className="text-sm font-semibold">Réception</legend>
          <div className="mt-2 grid gap-2">
            {([["PICKUP", "Retrait sur place (Cocody)"], ["DELIVERY", "Livraison"]] as const).map(([v, t]) => (
              <label key={v} className={`flex min-h-11 items-center gap-3 rounded-xl border px-4 ${mode === v ? "border-neon bg-neon/10" : "border-white/15"}`}>
                <input type="radio" name="mode" checked={mode === v} onChange={() => setMode(v)} className="accent-[#39FF14]" />
                {t}
              </label>
            ))}
          </div>
        </fieldset>
        {delivery ? (
          <>
            <div>
              <label htmlFor="zoneSlug" className="text-sm font-semibold">Commune</label>
              <select id="zoneSlug" name="zoneSlug" defaultValue="" className={field} {...aria("zoneSlug")}>
                <option value="" disabled>Choisir…</option>
                {zones.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
              </select>
              {err("zoneSlug")}
            </div>
            <div>
              <label htmlFor="address" className="text-sm font-semibold">Adresse de livraison</label>
              <input id="address" name="address" autoComplete="street-address" className={field} {...aria("address")} />
              {err("address")}
            </div>
          </>
        ) : null}
        <div>
          <label htmlFor="contactName" className="text-sm font-semibold">Nom</label>
          <input id="contactName" name="contactName" autoComplete="name" className={field} {...aria("contactName")} />
          {err("contactName")}
        </div>
        <div>
          <label htmlFor="contactPhone" className="text-sm font-semibold">Téléphone</label>
          <input id="contactPhone" name="contactPhone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07 00 00 00 00" className={field} {...aria("contactPhone")} />
          {err("contactPhone")}
        </div>
        <div>
          <label htmlFor="contactEmail" className="text-sm font-semibold">Email</label>
          <input id="contactEmail" name="contactEmail" type="email" autoComplete="email" className={field} {...aria("contactEmail")} />
          {err("contactEmail")}
        </div>
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
        <div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="consentContact" className="mt-1 size-5 accent-[#39FF14]" {...aria("consentContact")} />
            <span>J&apos;accepte d&apos;être recontacté(e) au sujet de cette commande.</span>
          </label>
          {err("consentContact")}
        </div>
        <dl className="space-y-1 border-t border-white/10 pt-3 text-sm">
          <div className="flex justify-between"><dt>Sous-total</dt><dd>{formatFCFA(subtotal)}</dd></div>
          {delivery ? (
            <div className="flex justify-between">
              <dt>Livraison</dt>
              <dd>{deliveryFee === null ? "À confirmer" : formatFCFA(deliveryFee)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between text-base font-semibold">
            <dt>{toConfirm ? "Total estimé" : "Total"}{delivery && deliveryFee === null ? " (hors livraison)" : ""}</dt>
            <dd>{formatFCFA(total)}</dd>
          </div>
        </dl>
        {toConfirm ? <p className="text-sm text-muted">Prix final confirmé par l&apos;équipe avant paiement (il dépend du modèle).</p> : null}
        <Button type="submit" size="lg" disabled={pending || loading || lines.length === 0} className="w-full">
          {pending ? "Envoi…" : "Valider la commande"}
        </Button>
      </form>
    </div>
  );
}
