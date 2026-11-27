// Admin — Nouvel article.
import { BackLink, PageTitle } from "@/components/admin/AdminUi";
import ArticleForm from "@/components/admin/ArticleForm";
import { requireAdmin } from "@/lib/auth";

export default async function Page() {
  await requireAdmin();
  return (
    <main className="max-w-3xl">
      <BackLink href="/admin/actualites">Actualités</BackLink>
      <PageTitle title="Nouvel article" />
      <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <ArticleForm />
      </div>
    </main>
  );
}
