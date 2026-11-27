// Règle d'accès à l'administration, en fonction pure (sans base ni session) pour pouvoir la tester.
// Utilisée par requireAdmin() (pages) et par le garde des actions serveur d'administration.

export type AdminGate =
  | { allowed: true }
  | { allowed: false; reason: "UNAUTHENTICATED" | "FORBIDDEN"; redirectTo: string };

/** Non connecté → connexion ; connecté sans rôle ADMIN (client, coach) → refus ; ADMIN → accès. */
export function evaluateAdminAccess(profile: { role: string } | null | undefined): AdminGate {
  if (!profile) {
    return { allowed: false, reason: "UNAUTHENTICATED", redirectTo: `/connexion?suite=${encodeURIComponent("/admin")}` };
  }
  if (profile.role !== "ADMIN") {
    return { allowed: false, reason: "FORBIDDEN", redirectTo: "/compte?acces=refuse" };
  }
  return { allowed: true };
}
