// Formatage commun : montants en FCFA, dates à l'heure d'Abidjan, téléphones ivoiriens (+225).

export const TIME_ZONE = "Africa/Abidjan";
const NBSP = " ";

/** 25000 → "25 000 FCFA". Les montants sont toujours des entiers (pas de centimes en XOF). */
export function formatFCFA(amount: number): string {
  if (!Number.isInteger(amount)) {
    throw new Error(`Montant FCFA invalide (entier attendu) : ${amount}`);
  }
  const digits = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })
    .format(amount)
    .replace(/[  \s]/g, NBSP);
  return `${digits}${NBSP}FCFA`;
}

/** Date lisible en français, fuseau Africa/Abidjan. Ex. : "lundi 24 novembre 2026". */
export function formatDate(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...options,
  }).format(new Date(date));
}

/** Date + heure, fuseau Africa/Abidjan. Ex. : "lun. 24 nov. 2026, 14:30". */
export function formatDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

/**
 * Normalise un numéro ivoirien au format "+225XXXXXXXXXX" (10 chiffres après l'indicatif).
 * Accepte "07 12 34 56 78", "+225 0712345678", "00225 07-12-34-56-78"…
 * Renvoie null si le numéro n'est pas valide.
 */
export function normalizePhoneCI(input: string): string | null {
  let digits = input.replace(/[\s.\-()]/g, "");
  if (digits.startsWith("+225")) digits = digits.slice(4);
  else if (digits.startsWith("00225")) digits = digits.slice(5);
  else if (digits.startsWith("225") && digits.length === 13) digits = digits.slice(3);
  return /^\d{10}$/.test(digits) ? `+225${digits}` : null;
}

/**
 * Téléphone masqué pour une page publique : "+2250712345678" → "+225 07 ** ** ** 78".
 * Ne garde que les 2 premiers et les 2 derniers chiffres ; numéro invalide → "Numéro masqué" (jamais l'entrée brute).
 */
export function maskPhoneCI(input: string): string {
  const normalized = normalizePhoneCI(input);
  if (!normalized) return "Numéro masqué";
  const local = normalized.slice(4);
  return `+225 ${local.slice(0, 2)} ** ** ** ${local.slice(8)}`;
}

/** "+2250712345678" → "+225 07 12 34 56 78" (renvoie l'entrée telle quelle si invalide). */
export function formatPhoneCI(input: string): string {
  const normalized = normalizePhoneCI(input);
  if (!normalized) return input;
  const local = normalized.slice(4).match(/.{2}/g) ?? [];
  return `+225 ${local.join(" ")}`;
}
