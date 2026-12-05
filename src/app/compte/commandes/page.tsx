// Mes commandes : commandes boutique du client connecté.
import type { Metadata } from "next";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatFCFA } from "@/lib/format";
import { attachGuestOrdersToProfile, listProfileOrders } from "@/server/orders-read";

export const metadata: Metadata = { title: "Mes commandes", robots: { index: false } };

export default async function Page() {
  const profile = await requireProfile("/compte/commandes");
  // Rattache les commandes faites sans compte avec le même email confirmé ; jamais par téléphone.
  await attachGuestOrdersToProfile(profile);
  const orders = await listProfileOrders(profile);

  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">Mes commandes</h1>
      {orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
          <p>Vous n&apos;avez pas encore passé de commande.</p>
          <Button href="/boutique" className="mt-4">Voir la boutique</Button>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {orders.map((o) => (
            <li key={o.reference} className="rounded-2xl border border-white/10 bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="break-all font-semibold">{o.reference}</p>
                <span className="rounded-full border border-white/20 px-3 py-1 text-sm font-semibold">{o.statusLabel}</span>
              </div>
              <p className="mt-1 text-sm text-muted">{formatDate(o.createdAt)} · {o.fulfillmentLabel}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {o.items.map((i) => (
                  <li key={i.label} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      {i.productSlug ? <Link href={`/boutique/${i.productSlug}`} className="hover:text-neon">{i.label}</Link> : i.label} × {i.quantity}
                    </span>
                    <span className="shrink-0">{formatFCFA(i.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-right font-semibold">
                {o.priceToConfirm ? "Total estimé" : "Total"} : {formatFCFA(o.totalAmount)}
                {o.priceToConfirm ? <span className="block text-sm font-normal text-muted">Prix final à confirmer par notre équipe</span> : null}
                {o.deliveryFeePending ? <span className="block text-sm font-normal text-muted">Livraison à confirmer</span> : null}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
