// Schémas de validation Zod (à réutiliser côté serveur dès qu'une entrée est enregistrée).
import { z } from "zod";
import { normalizePhoneCI } from "./format";
import { abidjanDay, addYearsToIsoDay, isIsoDay } from "./dates";
import { communes, getCommune } from "@/content/communes";
import { services } from "@/content/services";
import { ageMinimumCours } from "@/content/cours";
import { CART_LIMITS, mergeCartItems } from "./shop/totals";

export const contactSubjects = ["Campagne publicitaire", "Cours de roller", "Boutique", "Autre demande"] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Indiquez votre nom.").max(80, "Nom trop long."),
  phone: z
    .string()
    .trim()
    .refine((v) => normalizePhoneCI(v) !== null, "Numéro ivoirien à 10 chiffres attendu (ex. 07 00 00 00 00).")
    .transform((v) => normalizePhoneCI(v) as string),
  email: z.union([z.literal(""), z.email("Adresse email invalide.")]).optional(),
  subject: z.enum(contactSubjects, "Choisissez un sujet."),
  message: z.string().trim().min(10, "Décrivez votre besoin en quelques mots.").max(1500, "Message trop long."),
});

export type ContactInput = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;

// ─── Demande de devis (étape 5) ──────────────────────────────────────────────
// Toutes les prestations pub sont sur devis : aucun montant n'est accepté du navigateur.
// Le schéma ignore (strip) tout champ inconnu, par exemple un « prix » ajouté à la main.

export const quoteSources = ["SERVICE_PAGE", "FREE_FORM"] as const;
/** Valeur envoyée par le formulaire libre quand le client ne sait pas quelle prestation choisir. */
export const UNKNOWN_SERVICE = "je-ne-sais-pas";

/** Unités de quantité proposées (libellés FR pour l'écran, les emails et WhatsApp). */
export const quantityUnits = {
  flyers: "flyers",
  prospectus: "prospectus",
  affiches: "affiches",
  echantillons: "échantillons",
  contacts: "contacts / fiches",
  unites: "unités",
} as const;
export type QuantityUnit = keyof typeof quantityUnits;

/** Valeurs identiques à l'énumération DurationUnit de la base. */
export const durationUnits = {
  HOUR: { one: "heure", many: "heures" },
  DAY: { one: "jour", many: "jours" },
  WEEK: { one: "semaine", many: "semaines" },
  MONTH: { one: "mois", many: "mois" },
} as const;
export type DurationUnitValue = keyof typeof durationUnits;

/** Bornes du brief (cohérentes avec les CHECK de la base : > 0 ; agents 1..1000). */
export const QUOTE_LIMITS = {
  quantity: { min: 1, max: 10_000_000 },
  durationValue: { min: 1, max: 365 },
  agentsCount: { min: 1, max: 1000 },
  messageMax: 1500,
  otherLocationMax: 200,
} as const;

/**
 * Champs d'une seule ligne (nom, entreprise, autre lieu) : ni retour à la ligne ni caractère de contrôle.
 * Empêche de glisser de faux paragraphes (ex. un faux lien) dans les emails et les écrans.
 */
export const SINGLE_LINE_FORBIDDEN = /[\r\n\u0000-\u001F\u007F]/;
/** Texte libre multiligne : \n, \r et \t permis, les autres caractères de contrôle refusés. */
export const MULTILINE_FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function isSingleLineText(value: string): boolean {
  return !SINGLE_LINE_FORBIDDEN.test(value);
}

/** Champ vide ("", null) → absent ; utile pour les champs facultatifs des formulaires. */
const emptyToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);
const trimmedOrUndefined = (v: unknown) => {
  if (typeof v !== "string") return emptyToUndefined(v);
  const t = v.trim();
  return t === "" ? undefined : t;
};

function optionalInt(min: number, max: number, label: string) {
  return z.preprocess(
    emptyToUndefined,
    z.coerce
      .number(`${label} : nombre attendu.`)
      .int(`${label} : nombre entier attendu.`)
      .min(min, `${label} : ${min} minimum.`)
      .max(max, `${label} : ${max.toLocaleString("fr-FR")} maximum.`)
      .optional(),
  );
}

const serviceSlugs = services.map((s) => s.slug);

const quoteZoneSchema = z
  .object({
    commune: z.string("Commune invalide.").refine((v) => getCommune(v) !== undefined, "Commune inconnue."),
    quartiers: z.array(z.string("Quartier invalide.").trim(), "Quartiers invalides.").max(20).default([]),
  })
  .superRefine((zone, ctx) => {
    const allowed = getCommune(zone.commune)?.quartiers ?? [];
    for (const [i, q] of zone.quartiers.entries()) {
      if (!allowed.includes(q)) {
        ctx.addIssue({ code: "custom", path: ["quartiers", i], message: `Le quartier « ${q} » ne fait pas partie de cette commune.` });
      }
    }
  })
  .transform((zone) => ({ commune: zone.commune, quartiers: [...new Set(zone.quartiers)] }));

export const quoteRequestSchema = z
  .object({
    source: z.enum(quoteSources, "Origine de la demande invalide."),
    serviceSlug: z.preprocess(
      (v) => (trimmedOrUndefined(v) === UNKNOWN_SERVICE ? undefined : trimmedOrUndefined(v)),
      z.enum(serviceSlugs as [string, ...string[]], "Choisissez une prestation de la liste.").optional(),
    ),
    quantity: optionalInt(QUOTE_LIMITS.quantity.min, QUOTE_LIMITS.quantity.max, "Quantité"),
    quantityUnit: z.preprocess(
      trimmedOrUndefined,
      z.enum(Object.keys(quantityUnits) as [QuantityUnit, ...QuantityUnit[]], "Unité de quantité invalide.").optional(),
    ),
    durationValue: optionalInt(QUOTE_LIMITS.durationValue.min, QUOTE_LIMITS.durationValue.max, "Durée"),
    durationUnit: z.preprocess(
      trimmedOrUndefined,
      z.enum(Object.keys(durationUnits) as [DurationUnitValue, ...DurationUnitValue[]], "Unité de durée invalide.").optional(),
    ),
    agentsCount: optionalInt(QUOTE_LIMITS.agentsCount.min, QUOTE_LIMITS.agentsCount.max, "Nombre d'agents"),
    zones: z.array(quoteZoneSchema, "Zones invalides.").max(communes.length, "Trop de zones.").default([]),
    otherLocation: z.preprocess(
      trimmedOrUndefined,
      z
        .string("Lieu invalide.")
        .max(QUOTE_LIMITS.otherLocationMax, "Texte trop long.")
        .refine(isSingleLineText, "Le lieu doit tenir sur une seule ligne, sans caractères spéciaux.")
        .optional(),
    ),
    desiredDate: z.preprocess(
      trimmedOrUndefined,
      z
        .string("Date invalide.")
        .refine(isIsoDay, "Date invalide (format attendu : AAAA-MM-JJ).")
        // Comparaison de chaînes AAAA-MM-JJ = comparaison chronologique. « Aujourd'hui » = à Abidjan.
        .refine((d) => d >= abidjanDay(), "La date souhaitée ne peut pas être dans le passé.")
        .refine((d) => d <= addYearsToIsoDay(abidjanDay(), 2), "La date souhaitée doit être dans les 2 prochaines années.")
        .optional(),
    ),
    message: z.preprocess(
      (v) => (typeof v === "string" ? v.trim() : v ?? ""),
      z
        .string("Message invalide.")
        .max(QUOTE_LIMITS.messageMax, "Message trop long.")
        .refine((v) => !MULTILINE_FORBIDDEN.test(v), "Le message contient des caractères non autorisés."),
    ),
    name: z
      .string("Indiquez votre nom.")
      .trim()
      .min(2, "Indiquez votre nom.")
      .max(80, "Nom trop long.")
      .refine(isSingleLineText, "Le nom doit tenir sur une seule ligne, sans caractères spéciaux."),
    company: z.preprocess(
      trimmedOrUndefined,
      z
        .string("Entreprise invalide.")
        .max(120, "Nom trop long.")
        .refine(isSingleLineText, "Le nom de l'entreprise doit tenir sur une seule ligne, sans caractères spéciaux.")
        .optional(),
    ),
    phone: z
      .string("Indiquez votre numéro de téléphone.")
      .trim()
      .refine((v) => normalizePhoneCI(v) !== null, "Numéro ivoirien à 10 chiffres attendu (ex. 07 00 00 00 00).")
      .transform((v) => normalizePhoneCI(v) as string),
    email: z
      .string("Indiquez votre adresse email.")
      .trim()
      .toLowerCase()
      .min(1, "Indiquez votre adresse email.")
      .max(254, "Adresse email trop longue.")
      .pipe(z.email("Adresse email invalide.")),
    consentContact: z.preprocess(
      (v) => (v === "on" || v === "true" ? true : v),
      z.literal(true, "Cochez « J'accepte d'être recontacté » pour envoyer la demande."),
    ),
    /** Piège à robots : champ caché qui doit rester vide. */
    website: z.preprocess((v) => v ?? "", z.string().max(0, "Demande refusée.")),
    /** Heure d'ouverture du formulaire (millisecondes) : un envoi en moins de 3 s est refusé côté serveur. */
    startedAt: z.coerce.number("Formulaire invalide, rechargez la page.").int().positive("Formulaire invalide, rechargez la page."),
  })
  .strip()
  .superRefine((v, ctx) => {
    if (v.source === "SERVICE_PAGE" && !v.serviceSlug) {
      ctx.addIssue({ code: "custom", path: ["serviceSlug"], message: "Choisissez une prestation." });
    }
    if (v.source === "FREE_FORM" && v.message.length < 10) {
      ctx.addIssue({ code: "custom", path: ["message"], message: "Décrivez votre besoin en quelques mots." });
    }
    if (v.zones.length === 0 && !v.otherLocation) {
      ctx.addIssue({ code: "custom", path: ["zones"], message: "Choisissez au moins une commune ou indiquez un autre lieu." });
    }
    const seen = new Set<string>();
    for (const [i, z] of v.zones.entries()) {
      if (seen.has(z.commune)) {
        ctx.addIssue({ code: "custom", path: ["zones", i, "commune"], message: "Cette commune est déjà choisie." });
      }
      seen.add(z.commune);
    }
    if (v.quantity !== undefined && !v.quantityUnit) {
      ctx.addIssue({ code: "custom", path: ["quantityUnit"], message: "Précisez l'unité (flyers, affiches…)." });
    }
    if (v.durationValue !== undefined && !v.durationUnit) {
      ctx.addIssue({ code: "custom", path: ["durationUnit"], message: "Précisez l'unité de durée." });
    }
  });

export type QuoteRequestInput = z.input<typeof quoteRequestSchema>;
export type QuoteRequestData = z.output<typeof quoteRequestSchema>;

export const courseKinds = ["domicile", "individuel", "collectif", "perfectionnement"] as const;

// ─── Demande de réservation de cours (étape 6) ──────────────────────────────
// Aucun montant ni statut n'est accepté du navigateur (champs inconnus ignorés) ; le prix n'est jamais lu ici.
// Les vérifications en base (créneau, places, commune desservie, niveau) sont faites par src/server/bookings.ts.

/** Identifiant de créneau (cuid) ou slug : format seulement, l'existence est vérifiée en base. */
const ID_PATTERN = /^[a-z0-9]{10,40}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const BOOKING_LIMITS = {
  nameMax: 80,
  addressMin: 5,
  addressMax: 200,
  notesMax: 1000,
  ageMax: 99,
  /** Date souhaitée : au plus 1 an à l'avance */
  preferredDateYears: 1,
} as const;

function singleLine(label: string, min: number, max: number, required: string) {
  return z
    .string(required)
    .trim()
    .min(min, required)
    .max(max, `${label} trop long.`)
    .refine(isSingleLineText, `${label} : une seule ligne, sans caractères spéciaux.`);
}

export const bookingRequestSchema = z
  .object({
    kind: z.enum(courseKinds, "Choisissez une formule."),
    sessionId: z.preprocess(trimmedOrUndefined, z.string("Créneau invalide.").regex(ID_PATTERN, "Créneau invalide.").optional()),
    levelSlug: z.preprocess(
      trimmedOrUndefined,
      z.string("Niveau invalide.").max(40, "Niveau invalide.").regex(SLUG_PATTERN, "Niveau invalide.").optional(),
    ),
    participantName: singleLine("Le nom de l'élève", 2, BOOKING_LIMITS.nameMax, "Indiquez le nom de l'élève."),
    participantAge: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number("Indiquez l'âge de l'élève.")
        .int("Âge : nombre entier attendu.")
        .min(ageMinimumCours, `Les cours sont ouverts à partir de ${ageMinimumCours} ans.`)
        .max(BOOKING_LIMITS.ageMax, "Âge invalide."),
    ),
    contactName: singleLine("Le nom", 2, BOOKING_LIMITS.nameMax, "Indiquez votre nom."),
    contactPhone: quoteRequestSchema.shape.phone,
    contactEmail: quoteRequestSchema.shape.email,
    zoneSlug: z.preprocess(
      trimmedOrUndefined,
      z.string("Commune invalide.").max(40, "Commune invalide.").regex(SLUG_PATTERN, "Commune invalide.").optional(),
    ),
    address: z.preprocess(
      trimmedOrUndefined,
      z
        .string("Adresse invalide.")
        .min(BOOKING_LIMITS.addressMin, "Adresse trop courte : précisez le quartier et un repère.")
        .max(BOOKING_LIMITS.addressMax, "Adresse trop longue.")
        .refine(isSingleLineText, "L'adresse doit tenir sur une seule ligne, sans caractères spéciaux.")
        .optional(),
    ),
    preferredDate: z.preprocess(
      trimmedOrUndefined,
      z
        .string("Date invalide.")
        .refine(isIsoDay, "Date invalide (format attendu : AAAA-MM-JJ).")
        .refine((d) => d >= abidjanDay(), "La date souhaitée ne peut pas être dans le passé.")
        .refine(
          (d) => d <= addYearsToIsoDay(abidjanDay(), BOOKING_LIMITS.preferredDateYears),
          "La date souhaitée doit être dans les 12 prochains mois.",
        )
        .optional(),
    ),
    notes: z.preprocess(
      trimmedOrUndefined,
      z
        .string("Message invalide.")
        .max(BOOKING_LIMITS.notesMax, "Message trop long.")
        .refine((v) => !MULTILINE_FORBIDDEN.test(v), "Le message contient des caractères non autorisés.")
        .optional(),
    ),
    consentContact: z.preprocess(
      (v) => (v === "on" || v === "true" ? true : v),
      z.literal(true, "Cochez « J'accepte d'être recontacté » pour envoyer la réservation."),
    ),
    /** Piège à robots : champ caché qui doit rester vide. */
    website: z.preprocess((v) => v ?? "", z.string().max(0, "Demande refusée.")),
    /** Heure d'ouverture du formulaire (millisecondes) : un envoi trop rapide est refusé côté serveur. */
    startedAt: z.coerce.number("Formulaire invalide, rechargez la page.").int().positive("Formulaire invalide, rechargez la page."),
  })
  .strip()
  .superRefine((v, ctx) => {
    if (v.kind === "collectif") {
      if (!v.sessionId) ctx.addIssue({ code: "custom", path: ["sessionId"], message: "Choisissez un créneau." });
      return;
    }
    if (v.sessionId) {
      ctx.addIssue({ code: "custom", path: ["sessionId"], message: "Le choix d'un créneau concerne seulement les cours en groupe." });
    }
    if (!v.zoneSlug) ctx.addIssue({ code: "custom", path: ["zoneSlug"], message: "Choisissez votre commune." });
    // Règle métier n° 7 : cours à domicile = adresse obligatoire.
    if (v.kind === "domicile" && !v.address) {
      ctx.addIssue({ code: "custom", path: ["address"], message: "L'adresse est obligatoire pour un cours à domicile." });
    }
  })
  // Cours en groupe : la commune, le lieu et la date viennent du créneau ; ce que le navigateur envoie est ignoré.
  .transform((v) => (v.kind === "collectif" ? { ...v, zoneSlug: undefined, address: undefined, preferredDate: undefined } : v));

export type BookingRequestInput = z.input<typeof bookingRequestSchema>;
export type BookingRequestData = z.output<typeof bookingRequestSchema>;
export type BookingRequestField = keyof BookingRequestInput;

// ─── Panier et commande de la boutique (étape 7) ────────────────────────────
// Le navigateur n'envoie que des identifiants de variantes et des quantités : prix, libellés, totaux et statut
// sont TOUJOURS relus en base (règle n° 2) ; tout autre champ est ignoré (strip).
// Stock, variantes actives et commune desservie : vérifiés en base par src/server/orders.ts.

export const ORDER_LIMITS = {
  addressMin: 5,
  addressMax: 200,
} as const;

const cartItemSchema = z
  .object({
    variantId: z.string("Article invalide.").trim().regex(ID_PATTERN, "Article invalide."),
    quantity: z.coerce
      .number("Quantité invalide.")
      .int("Quantité : nombre entier attendu.")
      .min(1, "Quantité : 1 minimum.")
      .max(CART_LIMITS.maxQuantity, `Quantité : ${CART_LIMITS.maxQuantity} maximum par article.`),
  })
  .strip();

/** Lignes du panier : 1 à 20 lignes ; une même variante présente deux fois est fusionnée (20 maximum au total). */
export const cartItemsSchema = z
  .array(cartItemSchema, "Panier invalide.")
  .min(1, "Votre panier est vide.")
  .max(CART_LIMITS.maxLines, `${CART_LIMITS.maxLines} articles différents maximum par commande.`)
  .transform(mergeCartItems)
  .superRefine((items, ctx) => {
    for (const [i, item] of items.entries()) {
      if (item.quantity > CART_LIMITS.maxQuantity) {
        ctx.addIssue({ code: "custom", path: [i, "quantity"], message: `Quantité : ${CART_LIMITS.maxQuantity} maximum par article.` });
      }
    }
  });

export const orderRequestSchema = z
  .object({
    items: cartItemsSchema,
    contactName: singleLine("Le nom", 2, BOOKING_LIMITS.nameMax, "Indiquez votre nom."),
    contactPhone: quoteRequestSchema.shape.phone,
    contactEmail: quoteRequestSchema.shape.email,
    fulfillmentMode: z.enum(["DELIVERY", "PICKUP"], "Choisissez la livraison ou le retrait sur place."),
    zoneSlug: z.preprocess(
      trimmedOrUndefined,
      z.string("Commune invalide.").max(40, "Commune invalide.").regex(SLUG_PATTERN, "Commune invalide.").optional(),
    ),
    address: z.preprocess(
      trimmedOrUndefined,
      z
        .string("Adresse invalide.")
        .min(ORDER_LIMITS.addressMin, "Adresse trop courte : précisez le quartier et un repère.")
        .max(ORDER_LIMITS.addressMax, "Adresse trop longue.")
        .refine(isSingleLineText, "L'adresse doit tenir sur une seule ligne, sans caractères spéciaux.")
        .optional(),
    ),
    consentContact: z.preprocess(
      (v) => (v === "on" || v === "true" ? true : v),
      z.literal(true, "Cochez « J'accepte d'être recontacté » pour envoyer la commande."),
    ),
    /** Piège à robots : champ caché qui doit rester vide. */
    website: z.preprocess((v) => v ?? "", z.string().max(0, "Demande refusée.")),
    /** Heure d'ouverture du formulaire (millisecondes) : un envoi trop rapide est refusé côté serveur. */
    startedAt: z.coerce.number("Formulaire invalide, rechargez la page.").int().positive("Formulaire invalide, rechargez la page."),
  })
  .strip()
  .superRefine((v, ctx) => {
    if (v.fulfillmentMode !== "DELIVERY") return;
    // Règle n° 7 (appliquée à la livraison) : adresse et commune obligatoires ; la commune desservie est vérifiée en base.
    if (!v.zoneSlug) ctx.addIssue({ code: "custom", path: ["zoneSlug"], message: "Choisissez la commune de livraison." });
    if (!v.address) ctx.addIssue({ code: "custom", path: ["address"], message: "L'adresse de livraison est obligatoire." });
  })
  // Retrait sur place : commune et adresse envoyées ignorées.
  .transform((v) => (v.fulfillmentMode === "PICKUP" ? { ...v, zoneSlug: undefined, address: undefined } : v));

export type CartItemsInput = z.input<typeof cartItemsSchema>;
export type OrderRequestInput = z.input<typeof orderRequestSchema>;
export type OrderRequestData = z.output<typeof orderRequestSchema>;
export type OrderRequestField = keyof OrderRequestInput;

// ─── Comptes (étape 4) ───────────────────────────────────────────────────────

const emailField = z.string().trim().toLowerCase().pipe(z.email("Adresse email invalide."));

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Indiquez votre nom.").max(80, "Nom trop long."),
  email: emailField,
  phone: contactSchema.shape.phone,
  password: z
    .string()
    .min(8, "8 caractères minimum.")
    .max(72, "72 caractères maximum.")
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Mélangez des lettres et des chiffres."),
});

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Indiquez votre mot de passe.").max(72),
});

export type SignUpField = keyof z.input<typeof signUpSchema>;

// ─── Profil du client (étape 9) ──────────────────────────────────────────────
// Le téléphone et l'adresse sont facultatifs ici ; le rôle et l'email ne se modifient jamais par ce formulaire.
export const profileUpdateSchema = z.object({
  fullName: singleLine("Le nom", 2, 80, "Indiquez votre nom."),
  phone: z.preprocess(
    trimmedOrUndefined,
    z
      .string("Numéro invalide.")
      .refine((v) => normalizePhoneCI(v) !== null, "Numéro ivoirien à 10 chiffres attendu (ex. 07 00 00 00 00).")
      .transform((v) => normalizePhoneCI(v) as string)
      .optional(),
  ),
  zoneSlug: z.preprocess(
    trimmedOrUndefined,
    z.string("Commune invalide.").max(40, "Commune invalide.").regex(SLUG_PATTERN, "Commune invalide.").optional(),
  ),
  address: z.preprocess(
    trimmedOrUndefined,
    z
      .string("Adresse invalide.")
      .min(BOOKING_LIMITS.addressMin, "Adresse trop courte : précisez le quartier et un repère.")
      .max(BOOKING_LIMITS.addressMax, "Adresse trop longue.")
      .refine(isSingleLineText, "L'adresse doit tenir sur une seule ligne, sans caractères spéciaux.")
      .optional(),
  ),
});
