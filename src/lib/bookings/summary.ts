// Résumé « Voici votre réservation » : lignes pour l'écran + texte pour WhatsApp et les emails.
// Module pur. Aucun montant n'y figure jamais (rien de monétaire n'est lu ni stocké à la réservation).
import { getCommune } from "@/content/communes";
import { whatsappHref } from "@/content/contact";
import { cours } from "@/content/cours";
import { isoDayToDate } from "@/lib/dates";
import { formatDate, formatDateTime, formatPhoneCI, TIME_ZONE } from "@/lib/format";
import { truncateForWhatsapp, WHATSAPP_URL_MAX, type SummaryLine } from "@/lib/quotes/summary";
import type { BookingRequestData } from "@/lib/validation";
import type { BookingSessionInfo } from "./types";

export type { SummaryLine };

/** Champs utilisés par le résumé (tout autre champ, ex. un prix injecté, est ignoré). */
export type BookingSummaryInput = Pick<
  BookingRequestData,
  | "kind"
  | "participantName"
  | "participantAge"
  | "contactName"
  | "contactPhone"
  | "contactEmail"
  | "zoneSlug"
  | "address"
  | "preferredDate"
  | "notes"
>;

/** Données résolues côté serveur (base) : créneau choisi, niveau, nom de la commune. */
export type BookingSummaryContext = {
  session?: BookingSessionInfo | null;
  levelName?: string | null;
  zoneName?: string | null;
  holdExpiresAt?: Date | string | null;
};

export type BookingSummary = {
  reference: string | null;
  lines: SummaryLine[];
  text: string;
  whatsappText: string;
  whatsappHref: string;
};

const ELLIPSIS = "…";
const timeFormat = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });

export function courseLabel(kind: string): string {
  return cours.find((c) => c.slug === kind)?.nom ?? kind;
}

/** « sam. 5 déc. 2026, 09:00 – 11:00 » (heure d'Abidjan). */
export function sessionSlotLabel(session: Pick<BookingSessionInfo, "startsAt" | "endsAt">): string {
  return `${formatDateTime(session.startsAt)} – ${timeFormat.format(new Date(session.endsAt))}`;
}

export function sessionPlaceLabel(session: Pick<BookingSessionInfo, "location" | "zoneName">): string | undefined {
  const parts = [session.location, session.zoneName].filter((p): p is string => Boolean(p));
  return parts.length ? [...new Set(parts)].join(", ") : undefined;
}

export function buildBookingSummaryLines(
  data: BookingSummaryInput,
  reference?: string | null,
  ctx: BookingSummaryContext = {},
): SummaryLine[] {
  const lines: SummaryLine[] = [];
  const push = (label: string, value: string | undefined | null) => {
    if (value) lines.push({ label, value });
  };
  const session = data.kind === "collectif" ? ctx.session : null;

  push("Référence", reference);
  push("Formule", courseLabel(data.kind));
  if (session) {
    push("Créneau", sessionSlotLabel(session));
    push("Lieu", sessionPlaceLabel(session));
  } else {
    push("Commune", ctx.zoneName ?? (data.zoneSlug ? (getCommune(data.zoneSlug)?.name ?? data.zoneSlug) : undefined));
    push("Adresse", data.address);
    push("Date souhaitée", data.preferredDate ? formatDate(isoDayToDate(data.preferredDate)) : undefined);
  }
  push("Niveau", session?.levelName ?? ctx.levelName);
  push("Élève", `${data.participantName} (${data.participantAge} ans)`);
  push("Message", data.notes);
  push("Nom", data.contactName);
  push("Téléphone", formatPhoneCI(data.contactPhone));
  push("Email", data.contactEmail);
  if (session && ctx.holdExpiresAt) push("Place réservée jusqu'au", formatDateTime(ctx.holdExpiresAt));
  return lines;
}

function linesToText(lines: SummaryLine[]): string {
  return lines.map((l) => `${l.label} : ${l.value}`).join("\n");
}

/** Texte WhatsApp : intro + résumé ; si trop long, le message libre est raccourci en premier. */
export function buildBookingWhatsappText(
  data: BookingSummaryInput,
  reference?: string | null,
  ctx: BookingSummaryContext = {},
  maxUrl = WHATSAPP_URL_MAX,
): string {
  const intro = reference
    ? `Bonjour, je viens de réserver un cours de roller sur le site (réf. ${reference}).`
    : "Bonjour, je souhaite réserver un cours de roller.";
  const lines = buildBookingSummaryLines(data, reference, ctx).filter((l) => l.label !== "Référence");
  const compose = (notes: string | undefined) =>
    [intro, linesToText(lines.map((l) => (l.label === "Message" ? { ...l, value: notes ?? "" } : l)).filter((l) => l.value))].join(
      "\n\n",
    );

  const full = compose(data.notes);
  if (whatsappHref(full).length <= maxUrl || !data.notes) return truncateForWhatsapp(full, maxUrl);

  const notes = Array.from(data.notes);
  let lo = 0;
  let hi = notes.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (whatsappHref(compose(notes.slice(0, mid).join("").trimEnd() + ELLIPSIS)).length <= maxUrl) lo = mid;
    else hi = mid - 1;
  }
  const shortened = lo > 0 ? notes.slice(0, lo).join("").trimEnd() + ELLIPSIS : undefined;
  return truncateForWhatsapp(compose(shortened), maxUrl);
}

export function buildBookingSummary(
  data: BookingSummaryInput,
  reference?: string | null,
  ctx: BookingSummaryContext = {},
): BookingSummary {
  const lines = buildBookingSummaryLines(data, reference, ctx);
  const whatsappText = buildBookingWhatsappText(data, reference, ctx);
  return {
    reference: reference ?? null,
    lines,
    text: linesToText(lines),
    whatsappText,
    // Numéro lu dans src/content/contact.ts (source unique).
    whatsappHref: whatsappHref(whatsappText),
  };
}
