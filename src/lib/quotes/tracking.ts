// Suivi des devis (espace client et administration) : règles d'affichage pures, sans accès à la base.
// Règle clé : le prix n'existe pour le client qu'à partir de PRICED, et jamais pour un devis refusé.
import { whatsappHref } from "@/content/contact";
import { quoteStatusLabels, type QuoteStatusValue } from "@/lib/quotes/status";
import { buildQuoteSummaryLines, type QuoteSummaryInput, type SummaryLine } from "@/lib/quotes/summary";
import type { DurationUnitValue, QuantityUnit } from "@/lib/validation";

/** Statuts à partir desquels l'entreprise a chiffré le devis (le refus n'en fait pas partie). */
const pricedStatuses: readonly QuoteStatusValue[] = ["PRICED", "ACCEPTED", "PAID", "CONFIRMED"];

/**
 * Montant à afficher, ou null. Le prix n'est montré que si le devis est chiffré (statut ≥ PRICED, hors refus)
 * ET qu'un montant existe en base. En REQUESTED / REJECTED, même une valeur présente en base reste invisible.
 */
export function visiblePrice(status: QuoteStatusValue, pricedAmount: number | null | undefined): number | null {
  if (!pricedStatuses.includes(status)) return null;
  return typeof pricedAmount === "number" && Number.isInteger(pricedAmount) && pricedAmount > 0 ? pricedAmount : null;
}

/** Texte affiché à la place du prix (aucun délai inventé). */
export function priceFallbackText(status: QuoteStatusValue): string {
  return status === "REJECTED" || status === "CANCELLED" ? "Pas de prix pour cette demande" : "Prix en cours d'étude";
}

// ─── Pastille de statut : texte + couleur (jamais la couleur seule) ─────────
export const statusBadgeClasses: Record<QuoteStatusValue, { badge: string; dot: string }> = {
  REQUESTED: { badge: "border-amber-300/50 bg-amber-300/10 text-amber-200", dot: "bg-amber-300" },
  PRICED: { badge: "border-neon/50 bg-neon/10 text-neon", dot: "bg-neon" },
  ACCEPTED: { badge: "border-neon-soft/50 bg-neon-soft/10 text-neon-soft", dot: "bg-neon-soft" },
  PAID: { badge: "border-neon/60 bg-neon/15 text-neon", dot: "bg-neon" },
  REJECTED: { badge: "border-red-400/50 bg-red-400/10 text-red-300", dot: "bg-red-400" },
  CONFIRMED: { badge: "border-neon/60 bg-neon/15 text-neon", dot: "bg-neon" },
  CANCELLED: { badge: "border-red-400/50 bg-red-400/10 text-red-300", dot: "bg-red-400" },
};

// ─── Frise de suivi ─────────────────────────────────────────────────────────
export type TimelineState = "done" | "current" | "todo" | "rejected";
export type TimelineStep = {
  key: QuoteStatusValue;
  label: string;
  state: TimelineState;
  date: Date | null;
  /** Motif de refus (étape « Refusé » seulement) */
  reason?: string;
};

export type TimelineInput = {
  status: QuoteStatusValue;
  createdAt: Date;
  pricedAt?: Date | null;
  acceptedAt?: Date | null;
  paidAt?: Date | null;
  rejectedAt?: Date | null;
  rejectionReason?: string | null;
  cancelledAt?: Date | null;
};

const mainSteps = ["REQUESTED", "PRICED", "ACCEPTED", "PAID"] as const;

/** Demande reçue → Prix proposé → Accepté → Payé ; ou Demande reçue (→ Prix proposé) → Refusé. */
export function buildTimeline(q: TimelineInput): TimelineStep[] {
  const dates: Record<QuoteStatusValue, Date | null> = {
    REQUESTED: q.createdAt,
    PRICED: q.pricedAt ?? null,
    ACCEPTED: q.acceptedAt ?? null,
    PAID: q.paidAt ?? null,
    REJECTED: q.rejectedAt ?? null,
    CONFIRMED: q.paidAt ?? null,
    CANCELLED: q.cancelledAt ?? null,
  };
  const step = (key: QuoteStatusValue, state: TimelineState): TimelineStep => ({
    key,
    label: quoteStatusLabels[key],
    state,
    date: dates[key],
  });

  if (q.status === "REJECTED") {
    const steps = [step("REQUESTED", "done")];
    if (q.pricedAt) steps.push(step("PRICED", "done"));
    const rejected = step("REJECTED", "rejected");
    const reason = q.rejectionReason?.trim();
    if (reason) rejected.reason = reason;
    steps.push(rejected);
    return steps;
  }

  if (q.status === "CANCELLED") {
    const steps = [step("REQUESTED", "done")];
    if (q.acceptedAt) steps.push(step("ACCEPTED", "done"));
    if (q.paidAt) steps.push(step("CONFIRMED", "done"));
    const cancelled = step("CANCELLED", "rejected");
    const reason = q.rejectionReason?.trim();
    if (reason) cancelled.reason = reason;
    steps.push(cancelled);
    return steps;
  }

  // Devis instantané : Demande reçue → Accepté (prix calculé) → Confirmé (acompte payé).
  if (q.status === "CONFIRMED") return [step("REQUESTED", "done"), step("ACCEPTED", "done"), step("CONFIRMED", "done")];

  const index = mainSteps.indexOf(q.status);
  return mainSteps.map((key, i) => {
    // Le dernier statut atteint est « en cours », sauf Payé qui clôt le parcours.
    const state: TimelineState = i < index || (i === index && key === "PAID") ? "done" : i === index ? "current" : "todo";
    return step(key, state);
  });
}

// ─── Brief ──────────────────────────────────────────────────────────────────
export type BriefInput = {
  quantity: number | null;
  quantityUnit: string | null;
  durationValue: number | null;
  durationUnit: DurationUnitValue | null;
  agentsCount: number | null;
  otherLocation: string | null;
  desiredDate: Date | null;
  message: string;
  /** Zones du devis (slug de la commune + quartiers) */
  zones: { slug: string; quartiers: string[] }[];
};

/** Lignes du brief (quantité + unité, durée, agents, zones + quartiers, autre lieu, date souhaitée, message). */
export function buildBriefLines(q: BriefInput): SummaryLine[] {
  const data: QuoteSummaryInput = {
    serviceSlug: undefined,
    quantity: q.quantity ?? undefined,
    quantityUnit: (q.quantityUnit ?? undefined) as QuantityUnit | undefined,
    durationValue: q.durationValue ?? undefined,
    durationUnit: q.durationUnit ?? undefined,
    agentsCount: q.agentsCount ?? undefined,
    zones: q.zones.map((z) => ({ commune: z.slug, quartiers: z.quartiers })),
    otherLocation: q.otherLocation ?? undefined,
    desiredDate: q.desiredDate ? q.desiredDate.toISOString().slice(0, 10) : undefined,
    message: q.message,
    name: "",
    company: undefined,
    phone: "",
    email: "",
  } as QuoteSummaryInput;
  const wanted = ["Quantité", "Durée", "Nombre d'agents", "Zones", "Autre lieu", "Date souhaitée", "Message"];
  return buildQuoteSummaryLines(data).filter((l) => wanted.includes(l.label));
}

// ─── WhatsApp ───────────────────────────────────────────────────────────────
/** Lien vers le WhatsApp de l'entreprise, avec la référence du devis. */
export function clientQuoteWhatsappHref(reference: string): string {
  return whatsappHref(`Bonjour, je vous écris au sujet de ma demande de devis (réf. ${reference}).`);
}

/** Lien wa.me vers un client (numéro +225…), avec la référence. Renvoie null si le numéro est invalide. */
export function adminWhatsappHref(phone: string, reference: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (!/^225\d{10}$/.test(digits)) return null;
  const text = `Bonjour, nous revenons vers vous au sujet de votre demande de devis (réf. ${reference}) — SPORT ROLLER PUB MARKETING.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
