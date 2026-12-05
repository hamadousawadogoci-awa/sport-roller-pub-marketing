// Schémas Zod d'administration. Partagés entre les formulaires et les actions serveur (les actions revalident tout).
// Montants : entiers en FCFA. Aucun prix n'est jamais lu depuis le navigateur pour une vente : ici c'est l'entreprise qui fixe ses tarifs.
import { z } from "zod";
import { isIsoDay } from "@/lib/dates";
import { normalizePhoneCI } from "@/lib/format";
import { MULTILINE_FORBIDDEN, isSingleLineText } from "@/lib/validation";

export const MAX_FCFA = 100_000_000;
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID_RE = /^[A-Za-z0-9_-]{8,40}$/;

const empty = (v: unknown) => (v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? undefined : v);

export const idSchema = z.string("Identifiant invalide.").regex(ID_RE, "Identifiant invalide.");

/** Texte d'une ligne. */
export function line(label: string, min: number, max: number) {
  return z
    .string(`${label} : champ obligatoire.`)
    .trim()
    .min(min, min <= 1 ? `${label} : champ obligatoire.` : `${label} : ${min} caractères minimum.`)
    .max(max, `${label} : ${max} caractères maximum.`)
    .refine(isSingleLineText, `${label} : une seule ligne, sans caractères spéciaux.`);
}

export function optionalLine(label: string, max: number) {
  return z.preprocess(empty, line(label, 1, max).optional());
}

/** Texte multiligne. */
export function text(label: string, min: number, max: number) {
  return z
    .string(`${label} : champ obligatoire.`)
    .trim()
    .min(min, `${label} : ${min} caractères minimum.`)
    .max(max, `${label} : ${max} caractères maximum.`)
    .refine((v) => !MULTILINE_FORBIDDEN.test(v), `${label} : caractères non autorisés.`);
}

export function optionalText(label: string, max: number) {
  return z.preprocess(empty, text(label, 1, max).optional());
}

/** « 25 000 », « 25000 » → 25000. Les décimales, le texte et les négatifs sont refusés. */
function toIntLike(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const compact = v.replace(/[\s  ]/g, "");
  return /^\d{1,12}$/.test(compact) ? Number(compact) : v;
}

/** Montant FCFA entier, 0 à 100 000 000. */
export function fcfa(label: string, min = 0) {
  return z.preprocess(
    (v) => toIntLike(empty(v)),
    z
      .number(`${label} : nombre entier attendu (sans décimales).`)
      .int(`${label} : nombre entier attendu.`)
      .min(min, `${label} : ${min.toLocaleString("fr-FR")} FCFA minimum.`)
      .max(MAX_FCFA, `${label} : montant trop élevé.`),
  );
}

export function optionalFcfa(label: string) {
  return z.preprocess((v) => toIntLike(empty(v)), fcfa(label).optional());
}

export function intIn(label: string, min: number, max: number) {
  return z.preprocess(
    (v) => toIntLike(empty(v)),
    z
      .number(`${label} : nombre entier attendu.`)
      .int(`${label} : nombre entier attendu.`)
      .min(min, `${label} : ${min} minimum.`)
      .max(max, `${label} : ${max.toLocaleString("fr-FR")} maximum.`),
  );
}

export function optionalInt(label: string, min: number, max: number) {
  return z.preprocess((v) => toIntLike(empty(v)), intIn(label, min, max).optional());
}

/** Nombre entier relatif (ajustement de stock : -5, +10). */
export const signedInt = (label: string, maxAbs: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && /^[+-]?\d{1,6}$/.test(v.trim()) ? Number(v.trim()) : v),
    z.number(`${label} : nombre entier attendu (ex. 5 ou -2).`).int().min(-maxAbs, `${label} : trop grand.`).max(maxAbs, `${label} : trop grand.`),
  );

/** Case à cocher : présente = vrai. */
export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === "1", z.boolean());

export const slugSchema = z
  .string("Adresse (slug) : champ obligatoire.")
  .trim()
  .min(2, "Adresse (slug) : 2 caractères minimum.")
  .max(80, "Adresse (slug) : 80 caractères maximum.")
  .regex(SLUG_RE, "Adresse (slug) : minuscules, chiffres et tirets seulement (ex. casque-enfant).");

/** Téléphone ivoirien (+225, 10 chiffres), normalisé. */
export const phoneCI = z
  .string("Téléphone : champ obligatoire.")
  .trim()
  .refine((v) => normalizePhoneCI(v) !== null, "Numéro ivoirien à 10 chiffres attendu (ex. 07 00 00 00 00).")
  .transform((v) => normalizePhoneCI(v) as string);

export const optionalPhoneCI = z.preprocess(empty, phoneCI.optional());

/** Jour calendaire AAAA-MM-JJ valide. */
export const isoDay = (label: string) =>
  z.string(`${label} : date obligatoire.`).refine(isIsoDay, `${label} : date invalide.`);

/** « 2026-12-05 » + « 14:30 » (heure d'Abidjan, UTC+0 toute l'année) → Date. */
export function abidjanDateTime(day: string, time: string): Date | null {
  if (!isIsoDay(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  return new Date(`${day}T${time}:00.000Z`);
}

/** Image de produit / d'article : chemin du site (/media/…) ou adresse https. */
export const imageRef = z
  .string()
  .trim()
  .max(300, "Adresse d'image trop longue.")
  .refine((v) => (/^\/(?!\/)[\w\-./]+$/.test(v) || /^https:\/\/[^\s]+$/.test(v)) && !v.includes(".."), "Image : chemin du site (/media/…) ou adresse https.");

// ─── Devis ───────────────────────────────────────────────────────────────────

export const quotePriceSchema = z
  .object({
    reference: z.string().regex(/^[A-Z]{2,4}-\d{4}-\d{4,}$/, "Référence invalide."),
    pricedAmount: fcfa("Prix", 1),
    depositAmount: optionalFcfa("Acompte"),
    validUntil: isoDay("Valable jusqu'au"),
    adminNote: optionalText("Note interne", 1000),
  })
  .superRefine((q, ctx) => {
    if (q.depositAmount !== undefined && q.depositAmount > q.pricedAmount) {
      ctx.addIssue({ code: "custom", path: ["depositAmount"], message: "L'acompte ne peut pas dépasser le prix." });
    }
  });

export const quoteRejectSchema = z.object({
  reference: z.string().regex(/^[A-Z]{2,4}-\d{4}-\d{4,}$/, "Référence invalide."),
  reason: text("Motif du refus", 5, 500),
});

export const quoteCancelSchema = z.object({
  reference: z.string().regex(/^[A-Z]{2,4}-\d{4}-\d{4,}$/, "Référence invalide."),
  reason: text("Motif de l'annulation", 5, 500),
});

export const quoteNoteSchema = z.object({
  reference: z.string().regex(/^[A-Z]{2,4}-\d{4}-\d{4,}$/, "Référence invalide."),
  adminNote: optionalText("Note interne", 1000),
});

// ─── Prestations et formules ─────────────────────────────────────────────────

export const pricingModes = ["FIXED", "CALCULATED", "QUOTE_ONLY"] as const;
export const pricingModeLabels: Record<(typeof pricingModes)[number], string> = {
  QUOTE_ONLY: "Sur devis (aucun prix affiché)",
  FIXED: "Prix fixe",
  CALCULATED: "Prix calculé selon les options",
};

export const serviceSchema = z
  .object({
    id: idSchema,
    name: line("Nom", 2, 80),
    shortDescription: text("Description courte", 10, 300),
    pricingMode: z.enum(pricingModes, "Choisissez un mode de tarification."),
    basePrice: optionalFcfa("Prix de base"),
    isActive: checkbox,
    sortOrder: intIn("Ordre", 0, 999),
  })
  .superRefine((s, ctx) => {
    if (s.pricingMode !== "QUOTE_ONLY" && s.basePrice === undefined) {
      ctx.addIssue({ code: "custom", path: ["basePrice"], message: "Indiquez le prix de base (mode prix fixe ou calculé)." });
    }
  })
  .transform((s) => ({ ...s, basePrice: s.pricingMode === "QUOTE_ONLY" ? null : (s.basePrice ?? null) }));

export const optionKinds = ["QUANTITY", "DURATION", "AGENTS", "OPERATION_TYPE", "ZONE", "OTHER"] as const;
export const optionKindLabels: Record<(typeof optionKinds)[number], string> = {
  QUANTITY: "Quantité",
  DURATION: "Durée",
  AGENTS: "Nombre d'agents",
  OPERATION_TYPE: "Type d'opération",
  ZONE: "Zone",
  OTHER: "Autre",
};

export const serviceOptionSchema = z
  .object({
    id: z.preprocess(empty, idSchema.optional()),
    serviceId: idSchema,
    kind: z.enum(optionKinds, "Choisissez un type d'option."),
    label: line("Libellé", 2, 80),
    unit: optionalLine("Unité", 30),
    unitPrice: optionalFcfa("Prix unitaire"),
    minValue: optionalInt("Minimum", 0, 1_000_000),
    maxValue: optionalInt("Maximum", 0, 1_000_000),
    isRequired: checkbox,
    sortOrder: intIn("Ordre", 0, 999),
  })
  .superRefine((o, ctx) => {
    if (o.minValue !== undefined && o.maxValue !== undefined && o.minValue > o.maxValue) {
      ctx.addIssue({ code: "custom", path: ["maxValue"], message: "Le maximum doit être supérieur ou égal au minimum." });
    }
  });

export const courseTypeSchema = z.object({
  id: idSchema,
  name: line("Nom", 2, 80),
  description: text("Description", 10, 500),
  price: optionalFcfa("Prix"),
  priceUnit: optionalLine("Unité du prix", 40),
  isActive: checkbox,
  sortOrder: intIn("Ordre", 0, 999),
});

// ─── Coachs, créneaux ────────────────────────────────────────────────────────

export const coachSchema = z.object({
  id: z.preprocess(empty, idSchema.optional()),
  displayName: line("Nom affiché", 2, 80),
  bio: optionalText("Présentation", 800),
  phone: optionalPhoneCI,
  isActive: checkbox,
});

export const sessionSchema = z
  .object({
    id: z.preprocess(empty, idSchema.optional()),
    courseTypeId: idSchema,
    coachId: z.preprocess(empty, idSchema.optional()),
    levelId: z.preprocess(empty, idSchema.optional()),
    zoneId: z.preprocess(empty, idSchema.optional()),
    location: optionalLine("Lieu", 120),
    day: isoDay("Date"),
    startTime: z.string("Heure de début obligatoire.").regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure de début invalide (HH:MM)."),
    endTime: z.string("Heure de fin obligatoire.").regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure de fin invalide (HH:MM)."),
    capacity: intIn("Places", 1, 500),
  })
  .superRefine((s, ctx) => {
    if (s.endTime <= s.startTime) {
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "L'heure de fin doit être après l'heure de début." });
    }
  });

// ─── Commandes, réservations, demandes ───────────────────────────────────────

export const orderActionSchema = z.object({
  reference: z.string().regex(/^[A-Z]{2,4}-\d{4}-\d{4,}$/, "Référence invalide."),
  action: z.enum(["FULFILL", "CANCEL"], "Action inconnue."),
});

export const bookingActionSchema = z.object({
  reference: z.string().regex(/^[A-Z]{2,4}-\d{4}-\d{4,}$/, "Référence invalide."),
  action: z.enum(["CONFIRM", "CANCEL"], "Action inconnue."),
});

export const contactHandleSchema = z.object({ id: idSchema });

// ─── Produits ────────────────────────────────────────────────────────────────

export const productSchema = z.object({
  id: z.preprocess(empty, idSchema.optional()),
  name: line("Nom", 2, 120),
  slug: slugSchema,
  category: line("Catégorie", 2, 60),
  description: text("Description", 10, 2000),
  images: z.preprocess(
    (v) =>
      typeof v === "string"
        ? v
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
        : [],
    z.array(imageRef).max(8, "8 images maximum."),
  ),
  isActive: checkbox,
  unlimitedStock: checkbox,
  priceIsFrom: checkbox,
});

export const variantSchema = z.object({
  id: z.preprocess(empty, idSchema.optional()),
  productId: idSchema,
  sku: z
    .string("Référence (SKU) : champ obligatoire.")
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9_-]{1,39}$/, "Référence (SKU) : lettres, chiffres, tirets (2 à 40 caractères)."),
  size: optionalLine("Taille", 30),
  color: optionalLine("Couleur", 30),
  price: fcfa("Prix", 1),
  /** Stock initial (création seulement) */
  stock: z.preprocess((v) => toIntLike(empty(v) ?? "0"), intIn("Stock", 0, 100_000)),
  isActive: checkbox,
});

export const stockAdjustSchema = z.object({
  variantId: idSchema,
  delta: signedInt("Quantité", 100_000),
});

// ─── Actualités ──────────────────────────────────────────────────────────────

export const articleSchema = z.object({
  id: z.preprocess(empty, idSchema.optional()),
  title: line("Titre", 3, 140),
  slug: z.preprocess(empty, slugSchema.optional()),
  excerpt: optionalText("Résumé", 300),
  content: text("Contenu", 20, 20000),
  coverImage: z.preprocess(empty, imageRef.optional()),
  status: z.enum(["DRAFT", "PUBLISHED"], "Choisissez un statut."),
});

/** « Mon Premier Article ! » → « mon-premier-article » (accents retirés). */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
