// Résumé « Voici votre demande » : lignes pour l'écran + texte pour WhatsApp et les emails.
// Module pur. Aucun montant n'y figure jamais (toutes les prestations pub sont sur devis).
import { getCommune } from "@/content/communes";
import { whatsappHref } from "@/content/contact";
import { services } from "@/content/services";
import { formatDate, formatPhoneCI } from "@/lib/format";
import { isoDayToDate } from "@/lib/dates";
import { durationUnits, quantityUnits, type QuoteRequestData } from "@/lib/validation";

/** Champs utilisés par le résumé (les autres champs, ex. un prix injecté, sont ignorés). */
export type QuoteSummaryInput = Pick<
  QuoteRequestData,
  | "serviceSlug"
  | "quantity"
  | "quantityUnit"
  | "durationValue"
  | "durationUnit"
  | "agentsCount"
  | "zones"
  | "otherLocation"
  | "desiredDate"
  | "message"
  | "name"
  | "company"
  | "phone"
  | "email"
>;

export type SummaryLine = { label: string; value: string };

export type QuoteSummary = {
  reference: string | null;
  lines: SummaryLine[];
  /** Texte complet (emails) */
  text: string;
  /** Texte raccourci si besoin pour tenir dans un lien WhatsApp */
  whatsappText: string;
  whatsappHref: string;
};

/** Longueur maximale visée pour le lien wa.me (au-delà, certains navigateurs/téléphones tronquent). */
export const WHATSAPP_URL_MAX = 2000;
const ELLIPSIS = "…";

export function serviceLabel(slug: string | undefined): string {
  if (!slug) return "À définir avec vous";
  return services.find((s) => s.slug === slug)?.nom ?? slug;
}

export function zonesLabel(zones: QuoteSummaryInput["zones"]): string {
  return zones
    .map((z) => {
      const name = getCommune(z.commune)?.name ?? z.commune;
      return z.quartiers.length ? `${name} (${z.quartiers.join(", ")})` : name;
    })
    .join(", ");
}

export function buildQuoteSummaryLines(data: QuoteSummaryInput, reference?: string | null): SummaryLine[] {
  const lines: SummaryLine[] = [];
  const push = (label: string, value: string | undefined | null) => {
    if (value) lines.push({ label, value });
  };

  push("Référence", reference);
  push("Prestation", serviceLabel(data.serviceSlug));
  if (data.quantity !== undefined) {
    const unit = data.quantityUnit ? quantityUnits[data.quantityUnit] : "";
    push("Quantité", `${data.quantity.toLocaleString("fr-FR").replace(/\s/g, " ")} ${unit}`.trim());
  }
  if (data.durationValue !== undefined && data.durationUnit) {
    const u = durationUnits[data.durationUnit];
    push("Durée", `${data.durationValue} ${data.durationValue > 1 ? u.many : u.one}`);
  }
  if (data.agentsCount !== undefined) push("Nombre d'agents", String(data.agentsCount));
  push("Zones", zonesLabel(data.zones));
  push("Autre lieu", data.otherLocation);
  push("Date souhaitée", data.desiredDate ? formatDate(isoDayToDate(data.desiredDate)) : undefined);
  push("Message", data.message);
  push("Nom", data.name);
  push("Entreprise", data.company);
  push("Téléphone", formatPhoneCI(data.phone));
  push("Email", data.email);
  return lines;
}

function linesToText(lines: SummaryLine[]): string {
  return lines.map((l) => `${l.label} : ${l.value}`).join("\n");
}

/** Coupe `text` (sans casser un emoji ou un accent) pour que le lien WhatsApp reste sous `maxUrl` caractères. */
export function truncateForWhatsapp(text: string, maxUrl = WHATSAPP_URL_MAX): string {
  if (whatsappHref(text).length <= maxUrl) return text;
  const chars = Array.from(text);
  let lo = 0;
  let hi = chars.length;
  // Recherche du plus long début qui tient (le lien grandit avec le texte).
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (whatsappHref(chars.slice(0, mid).join("").trimEnd() + ELLIPSIS).length <= maxUrl) lo = mid;
    else hi = mid - 1;
  }
  return chars.slice(0, lo).join("").trimEnd() + ELLIPSIS;
}

/**
 * Texte WhatsApp : intro + résumé. Si c'est trop long, on raccourcit d'abord le message libre
 * (les coordonnées, la prestation et les zones restent entières), puis le texte entier en dernier recours.
 */
export function buildWhatsappText(data: QuoteSummaryInput, reference?: string | null, maxUrl = WHATSAPP_URL_MAX): string {
  const intro = reference
    ? `Bonjour, je viens d'envoyer une demande de devis sur le site (réf. ${reference}).`
    : "Bonjour, je souhaite un devis.";
  const lines = buildQuoteSummaryLines(data, reference).filter((l) => l.label !== "Référence");
  const compose = (message: string | undefined) =>
    [intro, linesToText(lines.map((l) => (l.label === "Message" ? { ...l, value: message ?? "" } : l)).filter((l) => l.value))].join("\n\n");

  const full = compose(data.message);
  if (whatsappHref(full).length <= maxUrl || !data.message) return truncateForWhatsapp(full, maxUrl);

  // Raccourcir uniquement le message libre.
  const msg = Array.from(data.message);
  let lo = 0;
  let hi = msg.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (whatsappHref(compose(msg.slice(0, mid).join("").trimEnd() + ELLIPSIS)).length <= maxUrl) lo = mid;
    else hi = mid - 1;
  }
  const shortened = lo > 0 ? msg.slice(0, lo).join("").trimEnd() + ELLIPSIS : undefined;
  return truncateForWhatsapp(compose(shortened), maxUrl);
}

export function buildQuoteSummary(data: QuoteSummaryInput, reference?: string | null): QuoteSummary {
  const lines = buildQuoteSummaryLines(data, reference);
  const whatsappText = buildWhatsappText(data, reference);
  return {
    reference: reference ?? null,
    lines,
    text: linesToText(lines),
    whatsappText,
    whatsappHref: quoteWhatsappHref(whatsappText),
  };
}

/** Lien wa.me vers le WhatsApp de l'entreprise (numéro lu dans contact.ts, source unique). */
export function quoteWhatsappHref(text: string): string {
  return whatsappHref(text);
}
