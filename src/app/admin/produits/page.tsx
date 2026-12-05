// Admin — Produits : liste avec stock total et alertes de stock bas.
import Link from "next/link";
import { Empty, PageTitle, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";
import { listProductsAdmin, LOW_STOCK } from "@/server/admin/shop";

export default async function Page() {
  const admin = await requireAdmin();
  const products = await listProductsAdmin(admin);
  return (
    <main>
      <PageTitle title="Produits" subtitle={`${products.length} produit${products.length > 1 ? "s" : ""}`} action={{ href: "/admin/produits/nouveau", label: "Nouveau produit" }} />
      {products.length === 0 ? (
        <Empty>Aucun produit. Créez le premier, puis ajoutez ses variantes (prix, taille, stock).</Empty>
      ) : (
        <ul className="mt-6 space-y-3">
          {products.map((p) => {
            const active = p.variants.filter((v) => v.isActive);
            const stock = active.reduce((n, v) => n + v.stock, 0);
            const low = !p.unlimitedStock && active.some((v) => v.stock <= LOW_STOCK);
            const from = active.length ? Math.min(...active.map((v) => v.price)) : null;
            return (
              <li key={p.id}>
                <Link href={`/admin/produits/${p.id}`} className="block rounded-2xl border border-white/10 bg-surface p-4 hover:border-neon">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{p.name}</span>
                    <StatusPill label={p.isActive ? "Visible" : "Masqué"} tone={p.isActive ? "ok" : "muted"} />
                    {active.length === 0 && <StatusPill label="Aucune variante active" tone="warn" />}
                    {low && active.length > 0 && <StatusPill label="Stock bas" tone="bad" />}
                  </div>
                  <p className="text-sm text-muted">
                    {p.category} · {active.length} variante{active.length > 1 ? "s" : ""} · {p.unlimitedStock ? "stock illimité" : `stock ${stock}`}
                    {from !== null && ` · à partir de ${formatFCFA(from)}`}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
