// Lien de paiement pour un client SANS compte (commande boutique ou réservation). Côté serveur uniquement.
// Le jeton est remis une seule fois au navigateur, juste après la commande/réservation ; il n'est pas stocké en base.
// Format : <type>.<référence>.<expiration en secondes>.<HMAC-SHA256 base64url> signé avec PAYMENT_LINK_SECRET.
// La référence (CMD-…, RS-…) se devine, mais pas la signature : sans le secret du serveur, impossible de forger un jeton.
// Il prouve seulement « c'est bien la personne qui vient de créer cet objet » : le montant est toujours relu en base.
import { createHmac, timingSafeEqual } from "node:crypto";

export type PayTokenKind = "order" | "booking";

/** Validité d'un lien de paiement : 7 jours (au-delà, le client se connecte ou nous écrit). */
export const PAY_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;
const TOKEN_PATTERN = /^(order|booking)\.((?:CMD|RS)-\d{4}-\d{4,6})\.(\d{10})\.([A-Za-z0-9_-]{43})$/;
const REFERENCE_PATTERN = /^(?:CMD|RS)-\d{4}-\d{4,6}$/;

function mac(secret: string, payload: string): Buffer {
  return createHmac("sha256", secret).update(`pay-link|${payload}`, "utf8").digest();
}

/** Crée un jeton pour (type, référence). */
export function createPayToken(kind: PayTokenKind, reference: string, secret: string, now: Date = new Date()): string {
  if (!REFERENCE_PATTERN.test(reference)) throw new Error("Référence invalide pour un lien de paiement");
  const exp = Math.floor(now.getTime() / 1000) + PAY_TOKEN_TTL_SECONDS;
  const payload = `${kind}.${reference}.${exp}`;
  return `${payload}.${mac(secret, payload).toString("base64url")}`;
}

/** Vrai si le jeton est authentique, non expiré et désigne exactement (type, référence). */
export function verifyPayToken(token: unknown, kind: PayTokenKind, reference: string, secret: string | null, now: Date = new Date()): boolean {
  if (!secret || typeof token !== "string" || token.length > 200) return false;
  const m = TOKEN_PATTERN.exec(token);
  if (!m || m[1] !== kind || m[2] !== reference) return false;
  if (Number(m[3]) < Math.floor(now.getTime() / 1000)) return false;
  const expected = mac(secret, `${m[1]}.${m[2]}.${m[3]}`);
  const received = Buffer.from(m[4]!, "base64url");
  return received.length === expected.length && timingSafeEqual(received, expected);
}
