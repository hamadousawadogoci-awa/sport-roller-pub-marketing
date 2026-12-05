// Formulaire de produit (création et modification). Photos : chemins du site ou adresses https, une par ligne.
import AdminForm from "@/components/admin/AdminForm";
import { CheckField, TextAreaField, TextField } from "@/components/ui/FormFields";
import { saveProductAction } from "@/server/admin/shop-actions";

type Props = { product?: { id: string; name: string; slug: string; category: string; description: string; images: string[]; isActive: boolean; unlimitedStock: boolean; priceIsFrom: boolean } };

export default function ProductForm({ product }: Props) {
  return (
    <AdminForm action={saveProductAction} submitLabel={product ? "Enregistrer le produit" : "Créer le produit"}>
      {product && <input type="hidden" name="id" value={product.id} />}
      <TextField name="name" label="Nom" defaultValue={product?.name} required />
      <TextField name="slug" label="Adresse (slug)" defaultValue={product?.slug} hint="Minuscules et tirets, ex. casque-enfant. Visible dans l'adresse de la page." required />
      <TextField name="category" label="Catégorie" defaultValue={product?.category} hint="Ex. Rollers, Protections, Packs, Skate et trottinettes, Accessoires." required />
      <TextAreaField name="description" label="Description" defaultValue={product?.description} rows={5} required />
      <TextAreaField name="images" label="Photos (une par ligne)" defaultValue={product?.images.join("\n")} rows={3} hint="Chemin du site (/media/…) ou adresse https. La première photo est la principale." />
      <CheckField name="isActive" label="Produit visible dans la boutique" defaultChecked={product?.isActive ?? true} />
      <CheckField name="unlimitedStock" label="Stock illimité (aucun décompte)" defaultChecked={product?.unlimitedStock ?? false} />
      <CheckField name="priceIsFrom" label="Prix « à partir de » (confirmé avant paiement)" defaultChecked={product?.priceIsFrom ?? false} />
    </AdminForm>
  );
}
