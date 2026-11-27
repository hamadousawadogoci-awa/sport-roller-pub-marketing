// Admin — Modifier ou supprimer un article.
import { notFound } from "next/navigation";
import AdminForm from "@/components/admin/AdminForm";
import { BackLink, PageTitle, Panel } from "@/components/admin/AdminUi";
import ArticleForm from "@/components/admin/ArticleForm";
import { requireAdmin } from "@/lib/auth";
import { getArticleAdmin } from "@/server/admin/content";
import { deleteArticleAction } from "@/server/admin/content-actions";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const article = await getArticleAdmin(admin, (await params).id);
  if (!article) notFound();
  return (
    <main className="max-w-3xl">
      <BackLink href="/admin/actualites">Actualités</BackLink>
      <PageTitle title={article.title} />
      <Panel title="Modifier" id="modifier">
        <ArticleForm article={article} />
      </Panel>
      <Panel title="Supprimer" id="supprimer">
        <AdminForm action={deleteArticleAction} submitLabel="Supprimer l'article" variant="outline" confirmText="Supprimer définitivement cet article ?">
          <input type="hidden" name="id" value={article.id} />
        </AdminForm>
      </Panel>
    </main>
  );
}
