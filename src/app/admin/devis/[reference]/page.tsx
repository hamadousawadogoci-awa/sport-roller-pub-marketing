// Admin — détail d'un devis : brief, suivi, chiffrage (REQUESTED → PRICED), refus, annulation, note interne.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Panel } from "@/components/admin/AdminUi";
import QuotePrice from "@/components/quotes/QuotePrice";
import QuoteStatusBadge from "@/components/quotes/QuoteStatusBadge";
import QuoteTimeline from "@/components/quotes/QuoteTimeline";
import { requireAdmin } from "@/lib/auth";
import { formatDate, formatDateTime, formatPhoneCI } from "@/lib/format";
import { parseQuoteReferenceParam } from "@/lib/quotes/reference";
import { adminWhatsappHref, buildBriefLines, buildTimeline } from "@/lib/quotes/tracking";
import { getQuoteForAdmin } from "@/server/quotes-read";
import { getQuoteAdminExtras } from "@/server/admin/quotes";
import { cancelQuoteAction, priceQuoteAction, rejectQuoteAction, saveQuoteNoteAction } from "@/server/admin/quotes-actions";
import { nextStatuses } from "@/lib/quotes/status";
import AdminForm from "@/components/admin/AdminForm";
import { MoneyField, TextAreaField, TextField } from "@/components/ui/FormFields";
import { formatFCFA } from "@/lib/format";

/** Date AAAA-MM-JJ dans `days` jours (Abidjan = UTC). */
function inDays(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

export default async function Page({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  // Format vérifié avant toute requête ; adresse mal formée (ex. « %E0 ») → 404, jamais d'erreur 500.
  const ref = parseQuoteReferenceParam(reference);
  if (!ref) notFound();
  const admin = await requireAdmin();
  const q = await getQuoteForAdmin(admin, ref);
  if (!q) notFound();

  const extras = await getQuoteAdminExtras(admin, q.reference);
  const defaultValidity = inDays(30);
  const wa = adminWhatsappHref(q.contactPhone, q.reference);
  const brief = buildBriefLines({ ...q, zones: q.zones.map((z) => ({ slug: z.zone.slug, quartiers: z.quartiers })) });
  const contact: [string, React.ReactNode][] = [
    ["Nom", q.contactName],
    ...(q.company ? ([["Entreprise", q.company]] as [string, React.ReactNode][]) : []),
    [
      "Téléphone",
      <a key="tel" href={`tel:${q.contactPhone}`} className="inline-flex min-h-11 items-center text-neon hover:underline">
        {formatPhoneCI(q.contactPhone)}
      </a>,
    ],
    ["Email", q.contactEmail ?? "Non renseigné"],
  ];

  return (
    <main>
      <Link href="/admin/devis" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-neon">
        ← Tous les devis
      </Link>
      <h1 className="mt-2 break-all font-display text-4xl tracking-wide">Devis {q.reference}</h1>
      <p className="mt-1 text-lg">{q.service?.name ?? "Prestation à préciser"}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <QuoteStatusBadge status={q.status} />
        <span className="text-sm text-muted">Demande du {formatDateTime(q.createdAt)}</span>
      </div>

      <section aria-labelledby="client" className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <h2 id="client" className="font-display text-2xl tracking-wide">
          Client
        </h2>
        <dl className="mt-3 space-y-3">
          {contact.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="break-all">{value}</dd>
            </div>
          ))}
        </dl>
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex min-h-11 items-center rounded-full border border-neon px-4 text-sm font-semibold text-neon hover:bg-neon hover:text-bg"
          >
            WhatsApp client
          </a>
        )}
      </section>

      <section aria-labelledby="brief" className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <h2 id="brief" className="font-display text-2xl tracking-wide">
          Brief
        </h2>
        <dl className="mt-3 space-y-3">
          {brief.map((l) => (
            <div key={l.label}>
              <dt className="text-sm text-muted">{l.label}</dt>
              <dd className="whitespace-pre-line break-words">{l.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="suivi" className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <h2 id="suivi" className="mb-4 font-display text-2xl tracking-wide">
          Suivi
        </h2>
        <QuoteTimeline steps={buildTimeline(q)} />
        <p className="mt-4">
          Prix : <QuotePrice status={q.status} price={q.price} />
          {q.price !== null && q.validUntil && (
            <span className="block text-sm text-muted">Valable jusqu&apos;au {formatDate(q.validUntil, { weekday: undefined })}</span>
          )}
        </p>
      </section>

      {q.status === "REQUESTED" && (
        <section aria-labelledby="chiffrer" className="mt-6 rounded-2xl border border-neon/40 bg-surface p-5">
          <h2 id="chiffrer" className="font-display text-2xl tracking-wide">
            Chiffrer ce devis
          </h2>
          <p className="mt-1 text-sm text-muted">Le client sera prévenu par email (s&apos;il en a donné un). Le paiement, après acceptation, est confirmé uniquement par le fournisseur.</p>
          <AdminForm action={priceQuoteAction} submitLabel="Envoyer le prix au client" className="mt-4 space-y-4">
            <input type="hidden" name="reference" value={q.reference} />
            <MoneyField name="pricedAmount" label="Prix du devis" required />
            <MoneyField name="depositAmount" label="Acompte (facultatif)" hint="En FCFA, jamais plus que le prix. Règle d'acompte à confirmer avec l'entreprise." />
            <TextField name="validUntil" type="date" label="Valable jusqu'au" defaultValue={defaultValidity} required />
            <TextAreaField name="adminNote" label="Note interne (invisible du client)" defaultValue={extras?.adminNote} rows={3} />
          </AdminForm>
        </section>
      )}

      {q.status === "PRICED" && extras?.pricedAmount != null && (
        <p className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
          Prix proposé : <strong className="text-neon">{formatFCFA(extras.pricedAmount)}</strong>
          {extras.depositAmount != null && <> · acompte {formatFCFA(extras.depositAmount)}</>}. En attente de la réponse du client.
        </p>
      )}

      {(q.status === "REQUESTED" || q.status === "PRICED") && (
        <Panel title="Refuser la demande" id="refuser">
          <AdminForm action={rejectQuoteAction} submitLabel="Refuser le devis" variant="outline" confirmText="Refuser ce devis ? Le client sera prévenu.">
            <input type="hidden" name="reference" value={q.reference} />
            <TextAreaField name="reason" label="Motif (envoyé au client)" rows={3} required />
          </AdminForm>
        </Panel>
      )}

      {q.status === "REJECTED" && extras?.rejectionReason && (
        <p className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">Motif du refus : {extras.rejectionReason}</p>
      )}

      {nextStatuses(q.status).includes("CANCELLED") && (
        <Panel title={q.status === "CONFIRMED" ? "Annuler la réservation" : "Annuler la demande"} id="annuler">
          {q.status === "CONFIRMED" && extras?.depositAmount != null && (
            <p className="mb-3 rounded-xl border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm text-amber-200">
              L&apos;acompte de {formatFCFA(extras.depositAmount)} a été payé : il n&apos;est pas remboursé automatiquement. Le remboursement se fait en présentiel avec le client.
            </p>
          )}
          <AdminForm
            action={cancelQuoteAction}
            submitLabel="Annuler"
            variant="outline"
            confirmText={`Annuler ${q.reference} ? Le client sera prévenu par email. Cette action est définitive.`}
          >
            <input type="hidden" name="reference" value={q.reference} />
            <TextAreaField name="reason" label="Motif (envoyé au client)" rows={3} required />
          </AdminForm>
        </Panel>
      )}

      {q.status === "CANCELLED" && extras?.rejectionReason && (
        <p className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">Motif de l&apos;annulation : {extras.rejectionReason}</p>
      )}

      <Panel title="Note interne" id="note">
        <AdminForm action={saveQuoteNoteAction} submitLabel="Enregistrer la note" variant="outline">
          <input type="hidden" name="reference" value={q.reference} />
          <TextAreaField name="adminNote" label="Visible seulement par l'administration" defaultValue={extras?.adminNote} rows={3} />
        </AdminForm>
      </Panel>
    </main>
  );
}
