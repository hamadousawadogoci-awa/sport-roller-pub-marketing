// Admin — Prestations pub : mode de tarification, prix de base (FCFA entiers), options et leurs tarifs.
import AdminForm from "@/components/admin/AdminForm";
import { Empty, PageTitle, StatusPill } from "@/components/admin/AdminUi";
import { CheckField, MoneyField, SelectField, TextAreaField, TextField } from "@/components/ui/FormFields";
import { optionKindLabels, optionKinds, pricingModeLabels, pricingModes } from "@/lib/admin/validation";
import { requireAdmin } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";
import { deleteServiceOptionAction, saveServiceOptionAction, updateServiceAction } from "@/server/admin/catalog-actions";
import { listServicesAdmin } from "@/server/admin/catalog";

const modeOptions = pricingModes.map((m) => ({ value: m, label: pricingModeLabels[m] }));
const kindOptions = optionKinds.map((k) => ({ value: k, label: optionKindLabels[k] }));

export default async function Page() {
  const admin = await requireAdmin();
  const services = await listServicesAdmin(admin);

  return (
    <main>
      <PageTitle title="Prestations pub" subtitle="Les prestations sont aujourd'hui toutes « sur devis » : les prix de base ne sont pas affichés sur le site tant qu'ils ne sont pas branchés." />
      {services.length === 0 && <Empty>Aucune prestation en base. Lancez le chargement des données de départ (npm run db:seed).</Empty>}
      <ul className="mt-6 space-y-4">
        {services.map((s) => (
          <li key={s.id}>
            <details className="rounded-2xl border border-white/10 bg-surface p-5">
              <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-3">
                <span className="font-display text-2xl tracking-wide">{s.name}</span>
                <StatusPill label={s.isActive ? "Active" : "Masquée"} tone={s.isActive ? "ok" : "muted"} />
                <span className="text-sm text-muted">
                  {pricingModeLabels[s.pricingMode]}
                  {s.basePrice !== null && ` · ${formatFCFA(s.basePrice)}`} · {s._count.quotes} devis
                </span>
              </summary>

              <AdminForm action={updateServiceAction} submitLabel="Enregistrer la prestation" className="mt-4 space-y-4">
                <input type="hidden" name="id" value={s.id} />
                <TextField name="name" label="Nom" defaultValue={s.name} required />
                <TextAreaField name="shortDescription" label="Description courte" defaultValue={s.shortDescription} rows={3} required />
                <SelectField name="pricingMode" label="Mode de tarification" defaultValue={s.pricingMode} options={modeOptions} />
                <MoneyField name="basePrice" label="Prix de base" defaultValue={s.basePrice} hint="Obligatoire en prix fixe ou calculé ; ignoré en « sur devis »." />
                <TextField name="sortOrder" type="number" inputMode="numeric" label="Ordre d'affichage" defaultValue={s.sortOrder} min={0} />
                <CheckField name="isActive" label="Prestation active" defaultChecked={s.isActive} />
              </AdminForm>

              <h3 className="mt-8 font-display text-xl tracking-wide">Options et tarifs</h3>
              {s.options.length === 0 && <p className="mt-2 text-sm text-muted">Aucune option.</p>}
              <ul className="mt-3 space-y-3">
                {s.options.map((o) => (
                  <li key={o.id}>
                    <details className="rounded-xl border border-white/10 p-3">
                      <summary className="min-h-11 cursor-pointer py-2 text-sm">
                        {o.label} · {optionKindLabels[o.kind]}
                        {o.unitPrice !== null && ` · ${formatFCFA(o.unitPrice)}`}
                      </summary>
                      <OptionForm serviceId={s.id} option={o} />
                      <AdminForm action={deleteServiceOptionAction} submitLabel="Supprimer l'option" variant="outline" confirmText="Supprimer cette option ?" className="mt-3">
                        <input type="hidden" name="id" value={o.id} />
                      </AdminForm>
                    </details>
                  </li>
                ))}
              </ul>
              <details className="mt-3 rounded-xl border border-dashed border-white/20 p-3">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-neon">Ajouter une option</summary>
                <OptionForm serviceId={s.id} />
              </details>
            </details>
          </li>
        ))}
      </ul>
    </main>
  );
}

type Option = { id: string; kind: string; label: string; unit: string | null; unitPrice: number | null; minValue: number | null; maxValue: number | null; isRequired: boolean; sortOrder: number };

function OptionForm({ serviceId, option }: { serviceId: string; option?: Option }) {
  return (
    <AdminForm action={saveServiceOptionAction} submitLabel={option ? "Enregistrer l'option" : "Ajouter l'option"} resetOnSuccess={!option} className="mt-3 space-y-4">
      <input type="hidden" name="serviceId" value={serviceId} />
      {option && <input type="hidden" name="id" value={option.id} />}
      <SelectField name="kind" label="Type" defaultValue={option?.kind ?? "QUANTITY"} options={kindOptions} />
      <TextField name="label" label="Libellé" defaultValue={option?.label} required />
      <TextField name="unit" label="Unité (facultatif)" defaultValue={option?.unit} />
      <MoneyField name="unitPrice" label="Prix unitaire (facultatif)" defaultValue={option?.unitPrice} />
      <TextField name="minValue" type="number" inputMode="numeric" label="Minimum" defaultValue={option?.minValue} min={0} />
      <TextField name="maxValue" type="number" inputMode="numeric" label="Maximum" defaultValue={option?.maxValue} min={0} />
      <TextField name="sortOrder" type="number" inputMode="numeric" label="Ordre" defaultValue={option?.sortOrder ?? 0} min={0} />
      <CheckField name="isRequired" label="Option obligatoire" defaultChecked={option?.isRequired} />
    </AdminForm>
  );
}
