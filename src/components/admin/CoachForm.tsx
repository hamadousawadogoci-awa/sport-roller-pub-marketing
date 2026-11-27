// Formulaire de coach (création et modification).
import AdminForm from "@/components/admin/AdminForm";
import { CheckField, TextAreaField, TextField } from "@/components/ui/FormFields";
import { saveCoachAction } from "@/server/admin/schedule-actions";

type Props = { coach?: { id: string; displayName: string; bio: string | null; phone: string | null; isActive: boolean } };

export default function CoachForm({ coach }: Props) {
  return (
    <AdminForm action={saveCoachAction} submitLabel={coach ? "Enregistrer" : "Ajouter le coach"}>
      {coach && <input type="hidden" name="id" value={coach.id} />}
      <TextField name="displayName" label="Nom affiché" defaultValue={coach?.displayName} required />
      <TextField name="phone" type="tel" inputMode="tel" label="Téléphone (facultatif)" defaultValue={coach?.phone} hint="Numéro ivoirien à 10 chiffres (+225)." />
      <TextAreaField name="bio" label="Présentation (facultatif)" defaultValue={coach?.bio} rows={4} />
      <CheckField name="isActive" label="Coach actif" defaultChecked={coach?.isActive ?? true} />
    </AdminForm>
  );
}
