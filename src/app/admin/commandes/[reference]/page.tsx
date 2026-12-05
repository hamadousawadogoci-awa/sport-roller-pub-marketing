// Admin — détail d'une commande : contenu, retrait / livraison, paiements (sans données brutes), actions de statut.
import { notFound } from "next/navigation";
import AdminForm from "@/components/admin/AdminForm";
import { BackLink, Dl, Panel, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatFCFA, formatPhoneCI } from "@/lib/format";
import { fulfillmentLabels, orderStatusLabel } from "@/lib/shop/status";
import { getOrderAdmin } from "@/server/admin/orders";
import { updateOrderStatusAction } from "@/server/admin/orders-actions";
import { paymentMethodLabels, paymentStatusLabels } from "@/server/payments-read";

export default async function Page({ params }: { params: Promise<{ reference: string }> }) {
  const admin = await requireAdmin();
  const { reference } = await params;
  const o = await getOrderAdmin(admin, reference);
  if (!o) notFound();
  const canFulfill = o.status === "PAID";
  const canCancel = o.status !== "FULFILLED" && o.status !== "CANCELLED";
  const mode = o.fulfillmentMode;

  return (
    <main>
      <BackLink href="/admin/commandes">Toutes les commandes</BackLink>
      <h1 className="mt-2 break-all font-display text-4xl tracking-wide">Commande {o.reference}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <StatusPill label={orderStatusLabel(o.status, mode)} tone={o.status === "PAID" ? "ok" : o.status === "PENDING_PAYMENT" ? "warn" : "muted"} />
        <span className="text-sm text-muted">Passée le {formatDateTime(o.createdAt)}</span>
      </div>

      <Panel title="Client et remise" id="client">
        <Dl
          rows={[
            ["Nom", o.contactName],
            ["Téléphone", <a key="t" href={`tel:${o.contactPhone}`} className="inline-flex min-h-11 items-center text-neon hover:underline">{formatPhoneCI(o.contactPhone)}</a>],
            ["Email", o.contactEmail ?? "Non renseigné"],
            ["Mode", mode ? fulfillmentLabels[mode] : "Non applicable"],
            ...(mode === "DELIVERY" ? ([["Adresse", `${o.deliveryAddress ?? ""}${o.zone ? ` (${o.zone.name})` : ""}`], ["Frais de livraison", o.deliveryFee === null ? "À confirmer" : formatFCFA(o.deliveryFee)]] as [string, string][]) : []),
          ]}
        />
      </Panel>

      <Panel title="Articles" id="articles">
        {o.items.length === 0 ? (
          <p className="text-muted">Aucune ligne.</p>
        ) : (
          <ul className="divide-y divide-white/10">
            {o.items.map((i) => (
              <li key={i.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{i.quantity} × {i.label}</span>
                <span className="text-neon">{formatFCFA(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-right text-lg">
          {o.priceToConfirm ? "Total estimé" : "Total"} : <strong className="text-neon">{formatFCFA(o.totalAmount)}</strong>
        </p>
        {o.priceToConfirm && <p className="mt-2 text-sm text-muted">Prix « à partir de » : à confirmer avec le client. Pas de paiement en ligne pour cette commande.</p>}
      </Panel>

      <Panel title="Paiements" id="paiements">
        {o.payments.length === 0 ? (
          <p className="text-muted">Aucun paiement enregistré. Le paiement est confirmé uniquement par le fournisseur de paiement, pas depuis cette page.</p>
        ) : (
          <ul className="space-y-2">
            {o.payments.map((p) => (
              <li key={p.reference} className="text-sm">
                {p.reference} · {formatFCFA(p.amount)} · {p.method ? (paymentMethodLabels[p.method] ?? p.method) : p.provider} · {paymentStatusLabels[p.status]} · {formatDateTime(p.confirmedAt ?? p.createdAt)}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {(canFulfill || canCancel) && (
        <Panel title="Actions" id="actions">
          <div className="flex flex-wrap gap-3">
            {canFulfill && (
              <AdminForm action={updateOrderStatusAction} submitLabel={mode === "DELIVERY" ? "Marquer comme livrée" : mode === "PICKUP" ? "Marquer comme retirée" : "Marquer comme terminée"} className="space-y-0">
                <input type="hidden" name="reference" value={o.reference} />
                <input type="hidden" name="action" value="FULFILL" />
              </AdminForm>
            )}
            {canCancel && (
              <AdminForm
                action={updateOrderStatusAction}
                submitLabel="Annuler la commande"
                variant="outline"
                confirmText={o.status === "PAID" ? "Annuler cette commande payée ? Le stock sera remis ; pensez à rembourser le client." : "Annuler cette commande ?"}
                className="space-y-0"
              >
                <input type="hidden" name="reference" value={o.reference} />
                <input type="hidden" name="action" value="CANCEL" />
              </AdminForm>
            )}
          </div>
          {o.status === "PAID" && <p className="mt-3 text-sm text-muted">Annuler une commande payée remet le stock une seule fois. Le remboursement se fait chez le fournisseur de paiement.</p>}
        </Panel>
      )}
    </main>
  );
}
