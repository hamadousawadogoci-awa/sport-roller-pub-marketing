// Formulaire de créneau (création et modification). Heures saisies à l'heure d'Abidjan.
import AdminForm from "@/components/admin/AdminForm";
import { SelectField, TextField } from "@/components/ui/FormFields";
import { saveSessionAction } from "@/server/admin/schedule-actions";

type Opt = { id: string; name: string };
type Props = {
  options: { courseTypes: Opt[]; coaches: { id: string; displayName: string }[]; levels: Opt[]; zones: Opt[] };
  session?: { id: string; courseTypeId: string; coachId: string | null; levelId: string | null; zoneId: string | null; location: string | null; startsAt: Date; endsAt: Date; capacity: number };
};

export default function SessionForm({ options, session }: Props) {
  const iso = (d: Date) => d.toISOString(); // Africa/Abidjan = UTC+0 toute l'année
  return (
    <AdminForm action={saveSessionAction} submitLabel={session ? "Enregistrer le créneau" : "Créer le créneau"}>
      {session && <input type="hidden" name="id" value={session.id} />}
      <SelectField name="courseTypeId" label="Formule" defaultValue={session?.courseTypeId} options={options.courseTypes.map((c) => ({ value: c.id, label: c.name }))} emptyLabel="Choisir…" required />
      <TextField name="day" type="date" label="Date" defaultValue={session ? iso(session.startsAt).slice(0, 10) : undefined} required />
      <div className="grid grid-cols-2 gap-4">
        <TextField name="startTime" type="time" label="Début" defaultValue={session ? iso(session.startsAt).slice(11, 16) : "09:00"} required />
        <TextField name="endTime" type="time" label="Fin" defaultValue={session ? iso(session.endsAt).slice(11, 16) : "10:00"} required />
      </div>
      <TextField name="capacity" type="number" inputMode="numeric" label="Places" defaultValue={session?.capacity ?? 10} min={1} required />
      <SelectField name="coachId" label="Coach" defaultValue={session?.coachId} options={options.coaches.map((c) => ({ value: c.id, label: c.displayName }))} emptyLabel="Non assigné" />
      <SelectField name="levelId" label="Niveau" defaultValue={session?.levelId} options={options.levels.map((l) => ({ value: l.id, label: l.name }))} emptyLabel="Tous niveaux" />
      <SelectField name="zoneId" label="Commune" defaultValue={session?.zoneId} options={options.zones.map((z) => ({ value: z.id, label: z.name }))} emptyLabel="Non précisée" />
      <TextField name="location" label="Lieu précis (facultatif)" defaultValue={session?.location} />
    </AdminForm>
  );
}
