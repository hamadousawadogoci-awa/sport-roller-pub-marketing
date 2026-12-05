// Admin — un produit : fiche, variantes (prix, taille, couleur, activation) et stock.
import { notFound } from "next/navigation";
import AdminForm from "@/components/admin/AdminForm";
import { BackLink, PageTitle, Panel, StatusPill } from "@/components/admin/AdminUi";
import ProductForm from "@/components/admin/ProductForm";
import { CheckField, MoneyField, TextField } from "@/components/ui/FormFields";
import { requireAdmin } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";
import { getProductAdmin, LOW_STOCK } from "@/server/admin/shop";
import { adjustStockAction, saveVariantAction } from "@/server/admin/shop-actions";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const product = await getProductAdmin(admin, (await params).id);
  if (!product) notFound();

  return (
    <main className="max-w-3xl">
      <BackLink href="/admin/produits">Produits</BackLink>
      <PageTitle title={product.name} />
      <Panel title="Fiche produit" id="fiche">
        <ProductForm product={product} />
      </Panel>

      <Panel title="Variantes, prix et stock" id="variantes">
        {product.variants.length === 0 && <p className="mb-4 text-muted">Aucune variante : le produit n&apos;apparaît pas dans la boutique tant qu&apos;il n&apos;a pas au moins une variante active.</p>}
        <ul className="space-y-4">
          {product.variants.map((v) => (
            <li key={v.id} className="rounded-xl border border-white/10 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{v.sku}</span>
                <span className="text-sm text-muted">{[v.size, v.color].filter(Boolean).join(" · ") || "Sans taille ni couleur"}</span>
                <span className="text-neon">{formatFCFA(v.price)}</span>
                {product.unlimitedStock
                  ? <StatusPill label="Stock illimité" tone="ok" />
                  : <StatusPill label={`Stock : ${v.stock}`} tone={v.stock === 0 ? "bad" : v.stock <= LOW_STOCK ? "warn" : "ok"} />}
                {!v.isActive && <StatusPill label="Désactivée" />}
              </div>

              <AdminForm action={adjustStockAction} submitLabel="Ajuster le stock" variant="outline" compact resetOnSuccess className="mt-3 space-y-3">
                <input type="hidden" name="variantId" value={v.id} />
                <TextField name="delta" label="Ajouter (+) ou retirer (−)" inputMode="text" placeholder="ex. 10 ou -2" hint="Le stock ne peut pas passer sous 0." />
              </AdminForm>

              <details className="mt-3">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-neon">Modifier la variante</summary>
                <VariantForm productId={product.id} variant={v} />
              </details>
            </li>
          ))}
        </ul>
        <details className="mt-4 rounded-xl border border-dashed border-white/20 p-3">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-neon">Ajouter une variante</summary>
          <VariantForm productId={product.id} />
        </details>
      </Panel>
    </main>
  );
}

function VariantForm({ productId, variant }: { productId: string; variant?: { id: string; sku: string; size: string | null; color: string | null; price: number; isActive: boolean } }) {
  return (
    <AdminForm action={saveVariantAction} submitLabel={variant ? "Enregistrer la variante" : "Ajouter la variante"} resetOnSuccess={!variant} className="mt-3 space-y-4">
      <input type="hidden" name="productId" value={productId} />
      {variant && <input type="hidden" name="id" value={variant.id} />}
      <TextField name="sku" label="Référence (SKU)" defaultValue={variant?.sku} required />
      <TextField name="size" label="Taille (facultatif)" defaultValue={variant?.size} />
      <TextField name="color" label="Couleur (facultatif)" defaultValue={variant?.color} />
      <MoneyField name="price" label="Prix" defaultValue={variant?.price} required />
      {!variant && <TextField name="stock" type="number" inputMode="numeric" label="Stock de départ" defaultValue={0} min={0} />}
      <CheckField name="isActive" label="Variante en vente" defaultChecked={variant?.isActive ?? true} />
    </AdminForm>
  );
}
