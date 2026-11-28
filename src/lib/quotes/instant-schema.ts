// Validation Zod du devis instantané (/pub/devis), côté serveur (CLAUDE.md §8).
// Le navigateur n'envoie que des quantités et des choix : aucun montant n'est accepté (champs inconnus ignorés),
// le prix est recalculé par src/lib/quotes/instant-pricing.ts.
import { z } from "zod";
import { abidjanDay } from "@/lib/dates";
import { quoteRequestSchema, QUOTE_LIMITS } from "@/lib/validation";
import {
  CARAVAN_LIMITS,
  FLYER_LIMITS,
  formulas,
  halfDaySlots,
  HOSTESS_LIMITS,
} from "./instant-pricing";

/** Origine enregistrée en base (colonne quotes.source). */
export const INSTANT_QUOTE_SOURCE = "INSTANT";

export const instantPrestations = ["flyers", "hotesses", "caravane"] as const;
export type InstantPrestation = (typeof instantPrestations)[number];

/** Prestation du devis instantané → fiche du catalogue (src/content/services.ts). */
export const instantServiceSlugs: Record<InstantPrestation, string> = {
  flyers: "distribution-flyers",
  hotesses: "hotesses",
  caravane: "parade-camions",
};

export const instantPrestationLabels: Record<InstantPrestation, string> = {
  flyers: "Distribution de flyers",
  hotesses: "Hôtesses événementielles",
  caravane: "Caravane publicitaire",
};

const shape = quoteRequestSchema.shape;
const emptyToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

function optionalCount(min: number, max: number, label: string) {
  return z.preprocess(
    emptyToUndefined,
    z.coerce
      .number(`${label} : nombre attendu.`)
      .int(`${label} : nombre entier attendu.`)
      .min(min, `${label} : ${min.toLocaleString("fr-FR")} minimum.`)
      .max(max, `${label} : ${max.toLocaleString("fr-FR")} maximum.`)
      .optional(),
  );
}

export const instantQuoteSchema = z
  .object({
    prestation: z.enum(instantPrestations, "Choisissez une prestation."),
    flyers: optionalCount(FLYER_LIMITS.min, FLYER_LIMITS.max, "Nombre de flyers"),
    formula: z.preprocess(emptyToUndefined, z.enum(formulas, "Choisissez une formule.").optional()),
    slot: z.preprocess(emptyToUndefined, z.enum(halfDaySlots, "Choisissez le matin ou l'après-midi.").optional()),
    hostesses: optionalCount(HOSTESS_LIMITS.min, HOSTESS_LIMITS.max, "Nombre d'hôtesses"),
    days: optionalCount(1, Math.max(HOSTESS_LIMITS.daysMax, CARAVAN_LIMITS.daysMax), "Nombre de jours"),
    zones: shape.zones,
    otherLocation: shape.otherLocation,
    message: z.preprocess(
      (v) => (typeof v === "string" ? v.trim() : (v ?? "")),
      z.string("Description invalide.").max(QUOTE_LIMITS.messageMax, "Description trop longue."),
    ),
    name: shape.name,
    phone: shape.phone,
    email: shape.email,
    desiredDate: z
      .string("Choisissez la date souhaitée.")
      .trim()
      .min(1, "Choisissez la date souhaitée.")
      .superRefine((d, ctx) => {
        const parsed = shape.desiredDate.safeParse(d);
        if (!parsed.success) {
          ctx.addIssue({ code: "custom", message: parsed.error.issues[0]?.message ?? "Date invalide." });
          return;
        }
        // Les équipes s'organisent la veille au plus tard : pas de réservation pour aujourd'hui.
        if (d <= abidjanDay()) ctx.addIssue({ code: "custom", message: "Choisissez une date à partir de demain." });
      }),
    website: shape.website,
    startedAt: shape.startedAt,
  })
  .strip()
  .superRefine((v, ctx) => {
    const need = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.prestation === "flyers") {
      if (v.flyers === undefined) need("flyers", "Indiquez le nombre de flyers.");
      if (!v.formula) need("formula", "Choisissez une formule.");
    }
    if (v.prestation === "hotesses") {
      if (v.hostesses === undefined) need("hostesses", "Indiquez le nombre d'hôtesses.");
      if (!v.formula) need("formula", "Choisissez une formule.");
      if (v.days === undefined || v.days > HOSTESS_LIMITS.daysMax) need("days", "Indiquez le nombre de jours.");
    }
    if (v.prestation === "caravane" && (v.days === undefined || v.days > CARAVAN_LIMITS.daysMax)) {
      need("days", "Indiquez le nombre de jours.");
    }
    if (v.prestation !== "caravane" && v.formula === "HALF_DAY" && !v.slot) {
      need("slot", "Choisissez le matin ou l'après-midi.");
    }
    if (v.zones.length === 0 && !v.otherLocation) need("zones", "Choisissez au moins une commune ou indiquez une autre ville.");
    const seen = new Set<string>();
    for (const [i, z] of v.zones.entries()) {
      if (seen.has(z.commune)) ctx.addIssue({ code: "custom", path: ["zones", i, "commune"], message: "Cette commune est déjà choisie." });
      seen.add(z.commune);
    }
  })
  .transform((v) => ({
    ...v,
    // Champs sans objet pour la prestation choisie : effacés (jamais enregistrés par erreur).
    flyers: v.prestation === "flyers" ? v.flyers : undefined,
    hostesses: v.prestation === "hotesses" ? v.hostesses : undefined,
    days: v.prestation === "flyers" ? undefined : v.days,
    formula: v.prestation === "caravane" ? undefined : v.formula,
    slot: v.prestation !== "caravane" && v.formula === "HALF_DAY" ? v.slot : undefined,
  }));

export type InstantQuoteInput = z.input<typeof instantQuoteSchema>;
export type InstantQuoteData = z.output<typeof instantQuoteSchema>;
