// Admin — Nouveau produit.
import { BackLink, PageTitle } from "@/components/admin/AdminUi";
import ProductForm from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/auth";

export default async function Page() {
  await requireAdmin();
  return (
    <main className="max-w-2xl">
      <BackLink href="/admin/produits">Produits</BackLink>
      <PageTitle title="Nouveau produit" />
      <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <ProductForm />
      </div>
    </main>
  );
}
