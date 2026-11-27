"use client";
// Formulaire du profil client. La validation définitive se fait côté serveur (src/server/profile-actions.ts).
import { useActionState } from "react";
import Button from "@/components/ui/Button";
import { updateProfileAction, type ProfileFormState } from "@/server/profile-actions";

const field =
  "mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-surface px-4 py-2 text-text placeholder:text-muted focus:border-neon";

type Props = {
  defaults: { fullName: string; phone: string; zoneSlug: string; address: string };
  zones: { slug: string; name: string }[];
};

export default function ProfileForm({ defaults, zones }: Props) {
  const [state, formAction, pending] = useActionState<ProfileFormState, FormData>(updateProfileAction, {});
  const err = (name: string) => state.fields?.[name];
  const aria = (name: string) => ({
    "aria-invalid": err(name) ? true : undefined,
    "aria-describedby": err(name) ? `${name}-err` : undefined,
  });
  const errorText = (name: string) =>
    err(name) ? (
      <p id={`${name}-err`} role="alert" className="mt-1 text-sm text-red-400">
        {err(name)}
      </p>
    ) : null;

  return (
    <form action={formAction} noValidate className="space-y-5">
      {state.error && (
        <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          {state.error}
        </p>
      )}
      {state.saved && (
        <p role="status" className="rounded-xl border border-neon/40 bg-neon/10 px-4 py-3 text-sm">
          Vos informations ont été enregistrées.
        </p>
      )}

      <div>
        <label htmlFor="fullName" className="text-sm font-semibold">Nom complet</label>
        <input id="fullName" name="fullName" autoComplete="name" required defaultValue={defaults.fullName} className={field} {...aria("fullName")} />
        {errorText("fullName")}
      </div>

      <div>
        <label htmlFor="phone" className="text-sm font-semibold">Téléphone</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07 00 00 00 00" defaultValue={defaults.phone} className={field} {...aria("phone")} />
        <p className="mt-1 text-sm text-muted">Numéro ivoirien à 10 chiffres (+225).</p>
        {errorText("phone")}
      </div>

      <div>
        <label htmlFor="zoneSlug" className="text-sm font-semibold">Commune par défaut</label>
        <select id="zoneSlug" name="zoneSlug" defaultValue={defaults.zoneSlug} className={field} {...aria("zoneSlug")}>
          <option value="">Non renseignée</option>
          {zones.map((z) => (
            <option key={z.slug} value={z.slug}>{z.name}</option>
          ))}
        </select>
        {errorText("zoneSlug")}
      </div>

      <div>
        <label htmlFor="address" className="text-sm font-semibold">Adresse par défaut</label>
        <input id="address" name="address" autoComplete="street-address" placeholder="Quartier et un repère" defaultValue={defaults.address} className={field} {...aria("address")} />
        {errorText("address")}
      </div>

      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}
