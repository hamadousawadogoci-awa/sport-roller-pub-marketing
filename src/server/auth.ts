"use server";
// Actions serveur des comptes : inscription, connexion, déconnexion.
// Toutes les entrées sont validées par Zod ici, côté serveur (CLAUDE.md §8).
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signInSchema, signUpSchema } from "@/lib/validation";

export type AuthFormState = {
  /** Erreur générale affichée en haut du formulaire */
  error?: string;
  /** Message de succès (ex. email de confirmation envoyé) */
  info?: string;
  /** Erreurs par champ */
  fields?: Record<string, string>;
  /** Valeurs à réafficher (jamais le mot de passe) */
  values?: Record<string, string>;
};

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0]);
    out[key] ??= issue.message;
  }
  return out;
}

function str(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

/** Messages Supabase → français simple. */
function authErrorMessage(code: string | undefined, fallback: string) {
  switch (code) {
    case "invalid_credentials":
      return "Email ou mot de passe incorrect.";
    case "email_not_confirmed":
      return "Confirmez d'abord votre adresse email (lien reçu par email).";
    case "user_already_exists":
    case "email_exists":
      return "Un compte existe déjà avec cet email. Connectez-vous.";
    case "weak_password":
      return "Mot de passe trop faible : choisissez-en un plus long.";
    case "over_request_rate_limit":
      return "Trop de tentatives. Réessayez dans quelques minutes.";
    case "over_email_send_rate_limit":
    case "email_address_not_authorized":
      return "L'email de confirmation n'a pas pu être envoyé pour le moment. Réessayez un peu plus tard ou contactez-nous sur WhatsApp.";
    default:
      return fallback;
  }
}

export async function signUpAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = { fullName: str(formData, "fullName"), email: str(formData, "email"), phone: str(formData, "phone") };
  const parsed = signUpSchema.safeParse({ ...values, password: str(formData, "password") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error.issues), values };

  const { fullName, email, phone, password } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // Lu par le déclencheur SQL qui crée le profil (le rôle, lui, est toujours CLIENT).
    options: { data: { full_name: fullName, phone } },
  });

  if (error) {
    return { error: authErrorMessage(error.code, "L'inscription n'a pas abouti. Réessayez."), values };
  }
  if (!data.session) {
    // Confirmation par email activée dans Supabase.
    return {
      info: `Vérifiez votre email pour confirmer votre compte. Nous avons envoyé un lien à ${email} : ouvrez-le, puis connectez-vous. Pensez à regarder dans les courriers indésirables (spams).`,
    };
  }
  redirect("/compte");
}

export async function signInAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = { email: str(formData, "email") };
  const parsed = signInSchema.safeParse({ ...values, password: str(formData, "password") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error.issues), values };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: authErrorMessage(error.code, "La connexion n'a pas abouti. Réessayez."), values };
  }
  redirect(safeNextPath(formData.get("suite")));
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}
