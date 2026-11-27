// Référence d'un paiement : PAY-<16 caractères aléatoires> (80 bits, crypto.randomBytes).
// Non séquentielle : elle sert aussi d'adresse de la page de retour (/paiement/confirmation?ref=…),
// qui n'affiche que l'état du paiement, le montant et la référence de l'objet payé (aucune donnée personnelle).
import { randomBytes } from "node:crypto";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // base32 de Crockford (sans I, L, O, U)
const PATTERN = /^PAY-[0-9A-HJKMNP-TV-Z]{16}$/;

export function generatePaymentReference(): string {
  const bytes = randomBytes(10);
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = ((value << 8) | b) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return `PAY-${out}`;
}

export function isPaymentReference(value: unknown): value is string {
  return typeof value === "string" && PATTERN.test(value);
}
