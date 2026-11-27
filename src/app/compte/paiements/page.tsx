// Mes paiements : historique des paiements du client connecté.
import type { Metadata } from "next";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { requireProfile } from "@/lib/auth";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { listProfilePayments } from "@/server/payments-read";

export const metadata: Metadata = { title: "Mes paiements", robots: { index: false } };

export default async function Page() {
  const profile = await requireProfile("/compte/paiements");
  const payments = await listProfilePayments(profile);

  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">Mes paiements</h1>
      {payments.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
          <p>Aucun paiement pour le moment.</p>
          <Button href="/boutique" className="mt-4">Voir la boutique</Button>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {payments.map((p) => (
            <li key={p.reference} className="rounded-2xl border border-white/10 bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-lg font-semibold">{formatFCFA(p.amount)}</p>
                <span className="rounded-full border border-white/20 px-3 py-1 text-sm font-semibold">{p.statusLabel}</span>
              </div>
              <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-muted">Moyen</dt>
                  <dd>{p.methodLabel}</dd>
                </div>
                <div>
                  <dt className="text-muted">Date</dt>
                  <dd>{formatDateTime(p.date)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Commande</dt>
                  <dd className="break-all">
                    <Link href={p.orderHref} className="font-semibold text-neon underline-offset-4 hover:underline">
                      {p.orderReference}
                    </Link>
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
