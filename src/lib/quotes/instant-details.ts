// Détail d'un devis instantané : calcul serveur → JSON enregistré (quotes.options) → lignes de récapitulatif
// (écran, page de confirmation, emails). Module pur.
import { formatDate, formatFCFA } from "@/lib/format";
import {
  caravanFromPrice,
  flyerOffer,
  formatRate,
  formulaInfo,
  hostessOffer,
  slotInfo,
  type Formula,
  type HalfDaySlot,
} from "./instant-pricing";
import { instantPrestationLabels, instantPrestations, type InstantPrestation } from "./instant-schema";

export type InstantDetails = {
  kind: "instant";
  prestation: InstantPrestation;
  formula: Formula | null;
  slot: HalfDaySlot | null;
  flyers: number | null;
  agents: number | null;
  hostesses: number | null;
  days: number | null;
  /** Prix unitaire (par agent ou par hôtesse et par jour) */
  unitPrice: number | null;
  subtotal: number;
  discountRate: number;
  discount: number;
  total: number;
  deposit: number;
  /** Caravane : prix indicatif « à partir de » (pas de paiement en ligne) */
  priceIsIndicative: boolean;
};

export type InstantChoice = {
  prestation: InstantPrestation;
  flyers?: number;
  formula?: Formula;
  slot?: HalfDaySlot;
  hostesses?: number;
  days?: number;
};

/** Calcule le détail (prix compris) à partir des seuls choix du client. null si incohérent. */
export function computeInstantDetails(c: InstantChoice): InstantDetails | null {
  const slot = c.formula === "HALF_DAY" ? (c.slot ?? null) : null;
  if (c.prestation === "flyers") {
    if (!c.flyers || !c.formula) return null;
    const o = flyerOffer(c.flyers, c.formula);
    if (!o) return null;
    return {
      kind: "instant", prestation: "flyers", formula: c.formula, slot, flyers: c.flyers, agents: o.agents, hostesses: null, days: null,
      unitPrice: o.pricePerAgent, subtotal: o.subtotal, discountRate: o.discountRate, discount: o.discount, total: o.total, deposit: o.deposit,
      priceIsIndicative: false,
    };
  }
  if (c.prestation === "hotesses") {
    if (!c.hostesses || !c.formula || !c.days) return null;
    const o = hostessOffer(c.hostesses, c.formula, c.days);
    if (!o) return null;
    return {
      kind: "instant", prestation: "hotesses", formula: c.formula, slot, flyers: null, agents: null, hostesses: c.hostesses, days: c.days,
      unitPrice: o.unitPrice, subtotal: o.subtotal, discountRate: 0, discount: 0, total: o.total, deposit: o.deposit, priceIsIndicative: false,
    };
  }
  if (!c.days) return null;
  const from = caravanFromPrice(c.days);
  if (from === null) return null;
  return {
    kind: "instant", prestation: "caravane", formula: null, slot: null, flyers: null, agents: null, hostesses: null, days: c.days,
    unitPrice: null, subtotal: from, discountRate: 0, discount: 0, total: from, deposit: 0, priceIsIndicative: true,
  };
}

const intOrNull = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

/** Relit le JSON enregistré en base ; null si ce n'est pas un devis instantané. */
export function parseInstantDetails(json: unknown): InstantDetails | null {
  if (!json || typeof json !== "object") return null;
  const o = json as Record<string, unknown>;
  if (o.kind !== "instant" || !instantPrestations.includes(o.prestation as InstantPrestation)) return null;
  const total = intOrNull(o.total);
  if (total === null) return null;
  return {
    kind: "instant",
    prestation: o.prestation as InstantPrestation,
    formula: o.formula === "HALF_DAY" || o.formula === "FULL_DAY" ? o.formula : null,
    slot: o.slot === "MORNING" || o.slot === "AFTERNOON" ? o.slot : null,
    flyers: intOrNull(o.flyers),
    agents: intOrNull(o.agents),
    hostesses: intOrNull(o.hostesses),
    days: intOrNull(o.days),
    unitPrice: intOrNull(o.unitPrice),
    subtotal: intOrNull(o.subtotal) ?? total,
    discountRate: typeof o.discountRate === "number" && o.discountRate >= 0 && o.discountRate < 1 ? o.discountRate : 0,
    discount: intOrNull(o.discount) ?? 0,
    total,
    deposit: intOrNull(o.deposit) ?? 0,
    priceIsIndicative: o.priceIsIndicative === true,
  };
}

export type RecapLine = { label: string; value: string; strong?: boolean };

export function formulaText(d: Pick<InstantDetails, "formula" | "slot">): string | null {
  if (!d.formula) return null;
  if (d.formula === "HALF_DAY") return d.slot ? `Demi-journée — ${slotInfo[d.slot].label.toLowerCase()} (${slotInfo[d.slot].hours})` : "Demi-journée";
  return `${formulaInfo.FULL_DAY.label} (${formulaInfo.FULL_DAY.hours})`;
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("fr-FR")} ${n > 1 ? many : one}`;

/** Lignes « prestation » + « prix » (sans coordonnées). */
export function instantRecapLines(
  d: InstantDetails,
  extra: { zones?: string[]; otherLocation?: string | null; desiredDate?: string | Date | null; message?: string | null; depositPaid?: boolean } = {},
): RecapLine[] {
  const lines: RecapLine[] = [{ label: "Prestation", value: instantPrestationLabels[d.prestation] }];
  const f = formulaText(d);
  if (f) lines.push({ label: "Formule", value: f });
  if (d.flyers !== null) lines.push({ label: "Flyers", value: d.flyers.toLocaleString("fr-FR") });
  if (d.agents !== null) lines.push({ label: "Agents", value: plural(d.agents, "agent", "agents") });
  if (d.hostesses !== null) lines.push({ label: "Hôtesses", value: plural(d.hostesses, "hôtesse", "hôtesses") });
  if (d.days !== null) lines.push({ label: "Durée", value: plural(d.days, "jour", "jours") });
  if (extra.zones?.length) lines.push({ label: "Zones", value: extra.zones.join(", ") });
  if (extra.otherLocation) lines.push({ label: "Autre ville", value: extra.otherLocation });
  if (extra.desiredDate) lines.push({ label: "Date souhaitée", value: formatDate(extra.desiredDate) });
  if (extra.message) lines.push({ label: "Description", value: extra.message });
  if (d.priceIsIndicative) {
    lines.push({ label: "Prix indicatif", value: `à partir de ${formatFCFA(d.total)}`, strong: true });
    return lines;
  }
  if (d.discount > 0) {
    lines.push({ label: "Prix avant réduction", value: formatFCFA(d.subtotal) });
    lines.push({ label: `Réduction (${formatRate(d.discountRate)})`, value: `− ${formatFCFA(d.discount)}` });
  }
  lines.push({ label: "Prix total", value: formatFCFA(d.total), strong: true });
  lines.push({ label: extra.depositPaid ? "Acompte payé (30 %)" : "Acompte à payer (30 %)", value: formatFCFA(d.deposit), strong: true });
  lines.push({ label: "Reste à payer", value: formatFCFA(d.total - d.deposit) });
  return lines;
}

export function recapText(lines: RecapLine[]): string {
  return lines.map((l) => `${l.label} : ${l.value}`).join("\n");
}
