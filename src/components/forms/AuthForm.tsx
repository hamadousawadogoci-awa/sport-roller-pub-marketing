"use client";
// Formulaires d'inscription et de connexion. La validation définitive se fait côté serveur (src/server/auth.ts).
import Link from "next/link";
import { useActionState, useState } from "react";
import Button from "@/components/ui/Button";
import { signInAction, signUpAction, type AuthFormState } from "@/server/auth";

const field =
  "mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-surface px-4 py-2 text-text placeholder:text-muted focus:border-neon";

type FieldDef = {
  name: string;
  label: string;
  type?: string;
  autoComplete: string;
  inputMode?: "email" | "tel" | "text";
  placeholder?: string;
  hint?: string;
};

const signUpFields: FieldDef[] = [
  { name: "fullName", label: "Nom complet", autoComplete: "name" },
  { name: "email", label: "Email", type: "email", inputMode: "email", autoComplete: "email" },
  { name: "phone", label: "Téléphone", type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "07 00 00 00 00" },
  {
    name: "password",
    label: "Mot de passe",
    type: "password",
    autoComplete: "new-password",
    hint: "8 caractères minimum, avec des lettres et des chiffres.",
  },
];

const signInFields: FieldDef[] = [
  { name: "email", label: "Email", type: "email", inputMode: "email", autoComplete: "email" },
  { name: "password", label: "Mot de passe", type: "password", autoComplete: "current-password" },
];

type Props = { mode: "signin" | "signup"; next?: string };

export default function AuthForm({ mode, next }: Props) {
  const action = mode === "signup" ? signUpAction : signInAction;
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(action, {});
  const [showPassword, setShowPassword] = useState(false);
  const fields = mode === "signup" ? signUpFields : signInFields;

  if (state.info) {
    return (
      <div role="status" className="rounded-2xl border border-neon/40 bg-surface p-5">
        <p className="font-display text-2xl tracking-wide text-neon">Encore une étape</p>
        <p className="mt-2">{state.info}</p>
        <Button href="/connexion" variant="outline" className="mt-4">
          Aller à la connexion
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      {next && <input type="hidden" name="suite" value={next} />}

      {state.error && (
        <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          {state.error}
        </p>
      )}

      {fields.map((f) => {
        const error = state.fields?.[f.name];
        const describedBy = [error ? `${f.name}-err` : "", f.hint ? `${f.name}-hint` : ""].filter(Boolean).join(" ");
        const isPassword = f.type === "password";
        return (
          <div key={f.name}>
            <label htmlFor={f.name} className="text-sm font-semibold">
              {f.label}
            </label>
            <input
              id={f.name}
              name={f.name}
              type={isPassword && showPassword ? "text" : (f.type ?? "text")}
              inputMode={f.inputMode}
              autoComplete={f.autoComplete}
              placeholder={f.placeholder}
              defaultValue={isPassword ? undefined : state.values?.[f.name]}
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy || undefined}
              className={field}
            />
            {f.hint && (
              <p id={`${f.name}-hint`} className="mt-1 text-sm text-muted">
                {f.hint}
              </p>
            )}
            {error && (
              <p id={`${f.name}-err`} role="alert" className="mt-1 text-sm text-red-400">
                {error}
              </p>
            )}
          </div>
        );
      })}

      <label className="flex min-h-11 items-center gap-3 text-sm text-muted">
        <input
          type="checkbox"
          checked={showPassword}
          onChange={(e) => setShowPassword(e.target.checked)}
          className="size-5 accent-neon"
        />
        Afficher le mot de passe
      </label>

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Un instant…" : mode === "signup" ? "Créer mon compte" : "Se connecter"}
      </Button>

      <p className="text-center text-sm text-muted">
        {mode === "signup" ? (
          <>
            Déjà un compte ?{" "}
            <Link href="/connexion" className="font-semibold text-neon underline-offset-4 hover:underline">
              Se connecter
            </Link>
          </>
        ) : (
          <>
            Pas encore de compte ?{" "}
            <Link href="/inscription" className="font-semibold text-neon underline-offset-4 hover:underline">
              Créer un compte
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
