// Lecture des devis pour l'espace client et l'administration (lecture seule, sans « use server »).
// Chaque fonction reçoit le profil connecté en paramètre ; l'identifiant du client ne vient jamais de l'URL.
// Les champs internes (ipHash, adminNote, userAgent…) ne sont jamais sélectionnés.
import { db } from "@/lib/db";
import { maskPhoneCI } from "@/lib/format";
import { hashGuestToken, isGuestTokenFormat } from "@/lib/quotes/guest-token";
import { isQuoteReference } from "@/lib/quotes/reference";
import { isQuoteStatus, type QuoteStatusValue } from "@/lib/quotes/status";
import { visiblePrice } from "@/lib/quotes/tracking";
import type { Prisma } from "@/generated/prisma/client";

export const ADMIN_PAGE_SIZE = 20;

const zonesSelect = {
  orderBy: { zone: { sortOrder: "asc" } },
  select: { quartiers: true, zone: { select: { slug: true, name: true } } },
} satisfies Prisma.Quote$zonesArgs;

const clientSelect = {
  reference: true,
  status: true,
  createdAt: true,
  pricedAmount: true,
  depositAmount: true,
  pricedAt: true,
  validUntil: true,
  cancelledAt: true,
  acceptedAt: true,
  paidAt: true,
  rejectedAt: true,
  rejectionReason: true,
  quantity: true,
  quantityUnit: true,
  durationValue: true,
  durationUnit: true,
  agentsCount: true,
  desiredDate: true,
  otherLocation: true,
  message: true,
  service: { select: { name: true } },
  zones: zonesSelect,
} satisfies Prisma.QuoteSelect;

const adminSelect = {
  ...clientSelect,
  contactName: true,
  contactPhone: true,
  contactEmail: true,
  company: true,
  /** Paiements encaissés (acompte d'une réservation annulée = à rembourser). */
  order: { select: { payments: { where: { status: "SUCCEEDED" }, select: { amount: true } } } },
} satisfies Prisma.QuoteSelect;

type ClientRow = Prisma.QuoteGetPayload<{ select: typeof clientSelect }>;
type AdminRow = Prisma.QuoteGetPayload<{ select: typeof adminSelect }>;

/** Remplace le montant brut par le montant affichable (null tant que le devis n'est pas chiffré). */
function withVisiblePrice<T extends ClientRow>(row: T) {
  const { pricedAmount, ...rest } = row;
  return { ...rest, price: visiblePrice(row.status, pricedAmount) };
}

export type ClientQuote = ReturnType<typeof withVisiblePrice<ClientRow>>;
export type AdminQuote = ReturnType<typeof withVisiblePrice<AdminRow>>;

/** Devis du client connecté, du plus récent au plus ancien. */
export async function listProfileQuotes(profile: { id: string }): Promise<ClientQuote[]> {
  const rows = await db.quote.findMany({
    where: { profileId: profile.id },
    orderBy: { createdAt: "desc" },
    select: clientSelect,
  });
  return rows.map(withVisiblePrice);
}

/** Un devis du client connecté ; null si la référence n'existe pas OU appartient à quelqu'un d'autre. */
export async function getProfileQuote(profile: { id: string }, reference: string): Promise<ClientQuote | null> {
  if (!isQuoteReference(reference)) return null;
  const row = await db.quote.findFirst({
    where: { reference, profileId: profile.id },
    select: clientSelect,
  });
  return row ? withVisiblePrice(row) : null;
}

function assertAdmin(admin: { role: string }) {
  if (admin.role !== "ADMIN") throw new Error("Accès réservé à l'administration.");
}

/** Statut demandé dans l'URL, ou null (valeur inconnue ignorée). */
export function parseStatusFilter(value: unknown): QuoteStatusValue | null {
  return isQuoteStatus(value) ? value : null;
}

/** Numéro de page demandé dans l'URL (entier ≥ 1, sinon 1). */
export function parsePage(value: unknown): number {
  const n = typeof value === "string" && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return n >= 1 ? n : 1;
}

/** Liste de tous les devis (ADMIN), filtre par statut, tri par date décroissante, 20 par page. */
export async function listQuotesForAdmin(
  admin: { role: string },
  opts: { status: QuoteStatusValue | null; page: number },
): Promise<{ items: AdminQuote[]; total: number; page: number; pageCount: number }> {
  assertAdmin(admin);
  const where: Prisma.QuoteWhereInput = opts.status ? { status: opts.status } : {};
  const total = await db.quote.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const page = Math.min(opts.page, pageCount);
  const rows = await db.quote.findMany({
    where,
    // Annulations : les plus récentes d'abord (date d'annulation), sinon date de la demande.
    orderBy: opts.status === "CANCELLED" ? [{ cancelledAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }] : { createdAt: "desc" },
    skip: (page - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
    select: adminSelect,
  });
  return { items: rows.map(withVisiblePrice), total, page, pageCount };
}

/** Montant encaissé en ligne pour un devis (0 si rien). */
export function paidAmountOf(q: { order: { payments: { amount: number }[] } | null }): number {
  return q.order?.payments.reduce((sum, p) => sum + p.amount, 0) ?? 0;
}

/** Résumé des annulations (ADMIN) : nombre et montant encaissé sur des demandes annulées (acomptes à rembourser). */
export async function cancelledQuotesSummary(admin: { role: string }): Promise<{ count: number; paidToRefund: number; withPayment: number }> {
  assertAdmin(admin);
  const [count, paid] = await Promise.all([
    db.quote.count({ where: { status: "CANCELLED" } }),
    db.payment.groupBy({
      by: ["orderId"],
      where: { status: "SUCCEEDED", order: { quote: { status: "CANCELLED" } } },
      _sum: { amount: true },
    }),
  ]);
  return { count, paidToRefund: paid.reduce((s, p) => s + (p._sum.amount ?? 0), 0), withPayment: paid.length };
}

/** Détail d'un devis (ADMIN). */
export async function getQuoteForAdmin(admin: { role: string }, reference: string): Promise<AdminQuote | null> {
  assertAdmin(admin);
  if (!isQuoteReference(reference)) return null;
  const row = await db.quote.findUnique({ where: { reference }, select: adminSelect });
  return row ? withVisiblePrice(row) : null;
}

// ─── Suivi sans compte (lien secret) ────────────────────────────────────────
/** Champs lus pour la page publique de suivi : jamais ipHash, adminNote, email, nom ni téléphone complet affiché. */
const guestSelect = {
  reference: true,
  status: true,
  createdAt: true,
  pricedAmount: true,
  depositAmount: true,
  pricedAt: true,
  validUntil: true,
  cancelledAt: true,
  acceptedAt: true,
  paidAt: true,
  rejectedAt: true,
  rejectionReason: true,
  contactPhone: true,
  otherLocation: true,
  service: { select: { name: true } },
  zones: zonesSelect,
} satisfies Prisma.QuoteSelect;

type GuestRow = Prisma.QuoteGetPayload<{ select: typeof guestSelect }>;
export type GuestQuote = Omit<GuestRow, "pricedAmount" | "contactPhone"> & { price: number | null; maskedPhone: string };

/**
 * Devis retrouvé par son lien secret (empreinte SHA-256 du jeton), ou null.
 * Jeton mal formé → null sans interroger la base ; même résultat qu'un jeton inconnu.
 */
export async function getQuoteByGuestToken(token: unknown): Promise<GuestQuote | null> {
  if (!isGuestTokenFormat(token)) return null;
  const row = await db.quote.findUnique({ where: { guestTokenHash: hashGuestToken(token) }, select: guestSelect });
  if (!row) return null;
  const { pricedAmount, contactPhone, ...rest } = row;
  return { ...rest, price: visiblePrice(row.status, pricedAmount), maskedPhone: maskPhoneCI(contactPhone) };
}
