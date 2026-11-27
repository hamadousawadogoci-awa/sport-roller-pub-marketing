// Garde de la couche données d'administration (défense en profondeur : la page et l'action appellent déjà requireAdmin()).
// Sans « use server » : jamais appelable depuis le navigateur.
import { evaluateAdminAccess } from "@/lib/auth-access";

export type AdminActor = { id: string; role: string };

/** Refuse tout acteur qui n'est pas ADMIN. À appeler en première ligne de chaque fonction d'administration. */
export function assertAdmin(admin: { role: string } | null | undefined): asserts admin is AdminActor {
  if (!evaluateAdminAccess(admin).allowed) throw new Error("Accès réservé à l'administration.");
}
