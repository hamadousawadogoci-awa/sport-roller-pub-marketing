// Types et aides communs aux formulaires d'administration (sans « use server », réutilisable côté client).
import type { ZodError } from "zod";

export type AdminFormState = {
  ok?: boolean;
  /** Message de succès */
  message?: string;
  /** Erreur générale */
  error?: string;
  /** Erreurs par champ */
  fields?: Record<string, string>;
  /** Pour une création : adresse où aller ensuite */
  redirectTo?: string;
};

export const emptyFormState: AdminFormState = {};

/** FormData → objet simple (chaînes seulement ; les fichiers sont ignorés). Plusieurs valeurs = tableau. */
export function formToObject(formData: FormData): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string" || key.startsWith("$ACTION")) continue;
    const prev = out[key];
    out[key] = prev === undefined ? value : Array.isArray(prev) ? [...prev, value] : [prev, value];
  }
  return out;
}

export function zodFields(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

export const TECHNICAL_ERROR = "L'enregistrement n'a pas abouti. Réessayez.";
