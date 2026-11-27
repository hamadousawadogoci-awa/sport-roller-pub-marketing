// Lien secret de suivi d'un devis sans compte (étape 5, lot F). Côté serveur uniquement (node:crypto).
// Le jeton (32 octets aléatoires, base64url, 43 caractères) n'est donné qu'une fois au client ;
// la base ne garde que son empreinte SHA-256. Avec 256 bits, deviner un jeton est impossible en pratique.
import { createHash, randomBytes } from "node:crypto";

export const GUEST_TRACKING_BASE = "/pub/devis/suivi";
const TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Nouveau jeton aléatoire (crypto.randomBytes, 256 bits), encodé en base64url sans remplissage. */
export function generateGuestToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** Vrai si la valeur a exactement le format d'un jeton (43 caractères base64url). */
export function isGuestTokenFormat(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

/** Empreinte SHA-256 (hex, 64 caractères) du jeton : c'est la seule valeur stockée en base. */
export function hashGuestToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Chemin de la page de suivi : /pub/devis/suivi/<jeton>. */
export function guestTrackingPath(token: string): string {
  return `${GUEST_TRACKING_BASE}/${token}`;
}
