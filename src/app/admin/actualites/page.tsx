// Admin — Actualités : liste des articles.
import Link from "next/link";
import { Empty, PageTitle, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { listArticlesAdmin } from "@/server/admin/content";

export default async function Page() {
  const admin = await requireAdmin();
  const articles = await listArticlesAdmin(admin);
  return (
    <main>
      <PageTitle title="Actualités" subtitle={`${articles.length} article${articles.length > 1 ? "s" : ""}`} action={{ href: "/admin/actualites/nouveau", label: "Nouvel article" }} />
      {articles.length === 0 ? (
        <Empty>Aucun article pour le moment.</Empty>
      ) : (
        <ul className="mt-6 space-y-3">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={`/admin/actualites/${a.id}`} className="block rounded-2xl border border-white/10 bg-surface p-4 hover:border-neon">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{a.title}</span>
                  <StatusPill label={a.status === "PUBLISHED" ? "Publié" : "Brouillon"} tone={a.status === "PUBLISHED" ? "ok" : "warn"} />
                </div>
                <p className="break-all text-sm text-muted">
                  /{a.slug} · modifié le {formatDateTime(a.updatedAt)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
