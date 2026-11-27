// Authentification et rôles (côté serveur uniquement).
// L'identité vient de Supabase Auth (jeton vérifié) ; le rôle vient de la table profiles, jamais du navigateur.
import { cache } from "react";
import { redirect } from "next/navigation";
import { evaluateAdminAccess } from "@/lib/auth-access";
import { db } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/generated/prisma/client";

/** Profil de la personne connectée, ou null. Mis en cache le temps d'une requête. */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const existing = await db.profile.findUnique({ where: { id: claims.sub } });
  if (existing) return existing;

  // Filet de sécurité : profil absent (compte créé avant le déclencheur SQL) → on le crée, rôle CLIENT.
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  return db.profile.upsert({
    where: { id: claims.sub },
    update: {},
    create: {
      id: claims.sub,
      email: typeof claims.email === "string" ? claims.email : "",
      fullName: typeof meta.full_name === "string" ? meta.full_name.slice(0, 80) : "",
      phone: typeof meta.phone === "string" ? meta.phone.slice(0, 20) : null,
    },
  });
});

/** Page réservée aux personnes connectées. */
export async function requireProfile(next = "/compte"): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/connexion?suite=${encodeURIComponent(next)}`);
  return profile;
}

/** Page réservée aux administrateurs (contrôle serveur, CLAUDE.md §8). */
export async function requireAdmin(): Promise<Profile> {
  const profile = await getCurrentProfile();
  const gate = evaluateAdminAccess(profile);
  if (!gate.allowed || !profile) redirect(gate.allowed ? "/connexion" : gate.redirectTo);
  return profile;
}

/** N'accepte qu'un chemin interne (évite de renvoyer vers un autre site après connexion). */
export function safeNextPath(value: unknown, fallback = "/compte"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}
