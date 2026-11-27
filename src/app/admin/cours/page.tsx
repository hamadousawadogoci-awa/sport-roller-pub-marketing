// Admin — Formules de cours : prix en FCFA, activation. (Les créneaux sont dans « Calendrier ».)
import AdminForm from "@/components/admin/AdminForm";
import { Empty, PageTitle, StatusPill } from "@/components/admin/AdminUi";
import { CheckField, MoneyField, TextAreaField, TextField } from "@/components/ui/FormFields";
import { requireAdmin } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";
import { listCourseTypesAdmin } from "@/server/admin/catalog";
import { updateCourseTypeAction } from "@/server/admin/catalog-actions";

export default async function Page() {
  const admin = await requireAdmin();
  const types = await listCourseTypesAdmin(admin);
  return (
    <main>
      <PageTitle title="Formules de cours" subtitle="Le prix d'un cours collectif réservé en ligne vient d'ici (jamais du navigateur). Prix vide = sur demande." />
      {types.length === 0 && <Empty>Aucune formule en base (npm run db:seed).</Empty>}
      <ul className="mt-6 space-y-4">
        {types.map((t) => (
          <li key={t.id}>
            <details className="rounded-2xl border border-white/10 bg-surface p-5">
              <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-3">
                <span className="font-display text-2xl tracking-wide">{t.name}</span>
                <StatusPill label={t.isActive ? "Active" : "Masquée"} tone={t.isActive ? "ok" : "muted"} />
                <span className="text-sm text-muted">
                  {t.price !== null ? `${formatFCFA(t.price)}${t.priceUnit ? ` ${t.priceUnit}` : ""}` : "Prix sur demande"} · {t._count.sessions} créneaux · {t._count.bookings} réservations
                </span>
              </summary>
              <AdminForm action={updateCourseTypeAction} submitLabel="Enregistrer la formule" className="mt-4 space-y-4">
                <input type="hidden" name="id" value={t.id} />
                <TextField name="name" label="Nom" defaultValue={t.name} required />
                <TextAreaField name="description" label="Description" defaultValue={t.description} rows={3} required />
                <MoneyField name="price" label="Prix" defaultValue={t.price} />
                <TextField name="priceUnit" label="Unité du prix" defaultValue={t.priceUnit} hint="Ex. « par séance »." />
                <TextField name="sortOrder" type="number" inputMode="numeric" label="Ordre" defaultValue={t.sortOrder} min={0} />
                <CheckField name="isActive" label="Formule active" defaultChecked={t.isActive} />
              </AdminForm>
            </details>
          </li>
        ))}
      </ul>
    </main>
  );
}
