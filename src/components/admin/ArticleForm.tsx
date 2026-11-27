// Formulaire d'actualité (création et modification).
import AdminForm from "@/components/admin/AdminForm";
import { SelectField, TextAreaField, TextField } from "@/components/ui/FormFields";
import { saveArticleAction } from "@/server/admin/content-actions";

type Props = { article?: { id: string; title: string; slug: string; excerpt: string | null; content: string; coverImage: string | null; status: "DRAFT" | "PUBLISHED" } };

export default function ArticleForm({ article }: Props) {
  return (
    <AdminForm action={saveArticleAction} submitLabel={article ? "Enregistrer" : "Créer l'article"}>
      {article && <input type="hidden" name="id" value={article.id} />}
      <TextField name="title" label="Titre" defaultValue={article?.title} required />
      <TextField name="slug" label="Adresse (slug)" defaultValue={article?.slug} hint="Laissez vide pour la créer à partir du titre." />
      <TextAreaField name="excerpt" label="Résumé (facultatif)" defaultValue={article?.excerpt} rows={3} />
      <TextAreaField name="content" label="Contenu" defaultValue={article?.content} rows={12} required />
      <TextField name="coverImage" label="Image de couverture (facultatif)" defaultValue={article?.coverImage} hint="Chemin du site (/media/…) ou adresse https." />
      <SelectField
        name="status"
        label="Statut"
        defaultValue={article?.status ?? "DRAFT"}
        options={[
          { value: "DRAFT", label: "Brouillon (non visible)" },
          { value: "PUBLISHED", label: "Publié" },
        ]}
      />
    </AdminForm>
  );
}
