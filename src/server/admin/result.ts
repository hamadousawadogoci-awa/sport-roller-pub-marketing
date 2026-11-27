// Résultat commun des opérations d'administration (sans « use server »).
import type { AdminFormState } from "@/lib/admin/form";

export type AdminResult =
  | { ok: true; message: string; redirectTo?: string }
  | { ok: false; error?: string; fields?: Record<string, string> };

export const done = (message: string, redirectTo?: string): AdminResult => ({ ok: true, message, redirectTo });
export const fail = (error: string, fields?: Record<string, string>): AdminResult => ({ ok: false, error, fields });

export function toFormState(r: AdminResult): AdminFormState {
  return r.ok ? { ok: true, message: r.message, redirectTo: r.redirectTo } : { error: r.error, fields: r.fields };
}

export function isUniqueViolation(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}
