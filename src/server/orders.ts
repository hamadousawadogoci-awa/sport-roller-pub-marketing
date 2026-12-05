// Logique métier des commandes de la boutique (étape 7). Côté serveur uniquement.
// Volontairement SANS "use server" : ces fonctions ne sont pas appelables depuis le navigateur.
// Points d'entrée publics : les actions `priceCart` et `createOrder` (src/server/shop-actions.ts).
//
// Règles (CLAUDE.md §7) :
// - n° 1 et 2 : montants en entiers FCFA, prix et libellés TOUJOURS relus en base (rien n'est lu du navigateur) ;
// - n° 4 : `confirmOrderPayment` est réservé au webhook signé (étape 8) ou à l'entreprise (étape 10) ;
// - n° 6 : le stock n'est décrémenté qu'à la confirmation du paiement, par une mise à jour conditionnelle
//   (`stock >= quantité`) dans une transaction : jamais de stock négatif, jamais de vente d'une variante à stock nul ;
// - n° 7 (livraison) : adresse + commune desservie ; n° 8 : notifications client + entreprise créées PENDING
//   dans la même transaction que la commande ; n° 9 : dates à l'heure d'Abidjan (affichage).
// Ordre des verrous : la commande d'abord, puis les variantes par identifiant croissant (pas d'interblocage).
import { db } from "@/lib/db";
import { abidjanYear } from "@/lib/dates";
import { isIpSaltMissingInProduction } from "@/lib/quotes/request-guards";
import { clientOrderEmail, clientOrderPaidEmail, companyOrderEmail, companyOrderPaidEmail } from "@/lib/shop/emails";
import { formatOrderReference, ORDER_REFERENCE_PREFIX } from "@/lib/shop/reference";
import { deliveryFeeFromEnv, orderExpiry, orderHoldMinutes } from "@/lib/shop/settings";
import type { FulfillmentModeValue, OrderStatusValue } from "@/lib/shop/status";
import { buildOrderSummary, type OrderSummaryInput } from "@/lib/shop/summary";
import { CART_LIMITS, computeOrderTotals, variantLabel } from "@/lib/shop/totals";
import type {
  CartIssue,
  CartLine,
  CreateOrderResult,
  OrderErrorCode,
  OutOfStockItem,
  PriceCartResult,
} from "@/lib/shop/types";
import { cartItemsSchema, orderRequestSchema } from "@/lib/validation";
import type { Prisma } from "@/generated/prisma/client";
import { companyNotificationEmail } from "./notifications";
import { hashIp } from "./quote-requests";

export type { CreateOrderResult, PriceCartResult };

/** Anti-spam (mêmes réglages que les devis et réservations). */
export const MIN_FILL_MS = 3000;
export const IP_LIMIT = { max: 3, windowMs: 10 * 60 * 1000 };
export const PHONE_LIMIT = { max: 5, windowMs: 24 * 60 * 60 * 1000 };
/** Évite d'inonder une boîte email d'accusés de réception. */
export const EMAIL_LIMIT = { max: 5, windowMs: 24 * 60 * 60 * 1000 };
/** Au-delà de 30 accusés client par heure (pic anormal), l'accusé reste PENDING ; l'entreprise est quand même prévenue. */
export const CLIENT_ACK_HOURLY_CAP = 30;
const CLIENT_ACK_WINDOW_MS = 60 * 60 * 1000;

type Tx = Prisma.TransactionClient;
type DbClient = Tx | typeof db;
const TX_OPTIONS = { timeout: 20_000, maxWait: 15_000 } as const;

export type OrderRequestContext = {
  /** IP du client (voir clientIpFromHeaders) ; jamais enregistrée en clair. */
  ip: string | null;
  /** Compte connecté, s'il y en a un. */
  profileId: string | null;
  now?: Date;
  siteUrl?: string;
  /** Délai de paiement (minutes) ; par défaut ORDER_HOLD_MINUTES. */
  holdMinutes?: number;
  /** Frais de livraison (FCFA) ; par défaut DELIVERY_FEE_FCFA (null = non définis). Pour les tests. */
  deliveryFee?: number | null;
};

type InternalResult = CreateOrderResult & { notificationIds?: string[] };

const MESSAGES = {
  spam: "Votre commande n'a pas pu être envoyée. Patientez quelques secondes puis réessayez.",
  ipLimit: "Vous avez déjà envoyé plusieurs commandes. Réessayez dans quelques minutes, ou écrivez-nous sur WhatsApp.",
  phoneLimit: "Ce numéro a déjà passé plusieurs commandes aujourd'hui. Écrivez-nous sur WhatsApp pour compléter votre achat.",
  emailLimit: "Plusieurs commandes ont déjà été envoyées avec ces coordonnées aujourd'hui. Écrivez-nous sur WhatsApp.",
  outOfStock: "Certains articles ne sont plus disponibles dans la quantité demandée. Vérifiez votre panier.",
  zone: "Cette commune n'est pas encore desservie pour la livraison. Choisissez le retrait sur place, ou écrivez-nous sur WhatsApp.",
  technical: "Un problème technique a empêché l'envoi. Réessayez dans un instant, ou écrivez-nous sur WhatsApp.",
} as const;

class OrderError extends Error {
  constructor(
    readonly code: OrderErrorCode,
    readonly userMessage: string,
    readonly field?: string,
    readonly items?: OutOfStockItem[],
  ) {
    super(code);
  }
}

function failure(code: OrderErrorCode, message: string, field?: string, items?: OutOfStockItem[]): InternalResult {
  return { ok: false, code, message, ...(field ? { errors: { [field]: message } } : {}), ...(items ? { items } : {}) };
}

/** Erreurs Zod → { champ: premier message } (ex. "items.0.quantity"). */
function fieldErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "form";
    out[key] ??= issue.message;
  }
  return out;
}

// ─── Variantes lues en base ─────────────────────────────────────────────────

type VariantRow = {
  id: string;
  size: string | null;
  color: string | null;
  price: number;
  stock: number;
  isActive: boolean;
  product: { slug: string; name: string; images: string[]; isActive: boolean; unlimitedStock: boolean; priceIsFrom: boolean };
};

async function loadVariants(client: DbClient, ids: readonly string[]): Promise<Map<string, VariantRow>> {
  const rows = await client.productVariant.findMany({
    where: { id: { in: [...ids] } },
    select: {
      id: true,
      size: true,
      color: true,
      price: true,
      stock: true,
      isActive: true,
      product: { select: { slug: true, name: true, images: true, isActive: true, unlimitedStock: true, priceIsFrom: true } },
    },
  });
  return new Map(rows.map((r) => [r.id, r]));
}

/** En vente : variante et produit actifs, prix strictement positif. */
function isSellable(v: VariantRow): boolean {
  return v.isActive && v.product.isActive && v.price > 0;
}

const labelOf = (v: VariantRow) => variantLabel(v.product.name, v.size, v.color);
const maxQuantityOf = (stock: number) => Math.max(0, Math.min(stock, CART_LIMITS.maxQuantity));
/** Stock utilisable : sans limite pour un article « stock illimité ». */
const stockOf = (v: VariantRow) => (v.product.unlimitedStock ? Number.MAX_SAFE_INTEGER : v.stock);

// ─── Panier recalculé ───────────────────────────────────────────────────────

/**
 * Recalcule le panier depuis la base : prix, libellés, quantités ramenées au stock disponible.
 * Les lignes en rupture ou retirées de la vente sont enlevées et signalées dans `issues` (messages en français).
 * Ne modifie rien en base.
 */
export async function priceCartItems(input: unknown, opts: { deliveryFee?: number | null } = {}): Promise<PriceCartResult> {
  const parsed = cartItemsSchema.safeParse(input);
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error.issues);
    return { ok: false, code: "VALIDATION", errors, message: Object.values(errors)[0] };
  }
  try {
    const items = parsed.data;
    const variants = await loadVariants(db, items.map((i) => i.variantId));
    const lines: CartLine[] = [];
    const issues: CartIssue[] = [];
    for (const item of items) {
      const v = variants.get(item.variantId);
      if (!v || !isSellable(v)) {
        issues.push({
          variantId: item.variantId,
          kind: "REMOVED",
          label: v ? labelOf(v) : null,
          requested: item.quantity,
          quantity: 0,
          message: v ? `« ${labelOf(v)} » n'est plus en vente : article retiré du panier.` : "Un article n'est plus en vente : il a été retiré du panier.",
        });
        continue;
      }
      const label = labelOf(v);
      const max = maxQuantityOf(stockOf(v));
      if (max === 0) {
        issues.push({ variantId: v.id, kind: "OUT_OF_STOCK", label, requested: item.quantity, quantity: 0, message: `« ${label} » est en rupture de stock : article retiré du panier.` });
        continue;
      }
      const quantity = Math.min(item.quantity, max);
      if (quantity < item.quantity) {
        issues.push({
          variantId: v.id,
          kind: "REDUCED",
          label,
          requested: item.quantity,
          quantity,
          message: `« ${label} » : il n'en reste que ${quantity}. Quantité ramenée à ${quantity}.`,
        });
      }
      lines.push({
        variantId: v.id,
        productSlug: v.product.slug,
        productName: v.product.name,
        label,
        size: v.size,
        color: v.color,
        image: v.product.images[0] ?? null,
        unitPrice: v.price,
        priceIsFrom: v.product.priceIsFrom,
        quantity,
        lineTotal: v.price * quantity,
        maxQuantity: max,
      });
    }
    const totals = computeOrderTotals(lines, "PICKUP", null);
    return {
      ok: true,
      lines,
      issues,
      subtotal: totals.subtotal,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      deliveryFee: opts.deliveryFee !== undefined ? opts.deliveryFee : deliveryFeeFromEnv(),
      currency: "XOF",
    };
  } catch (e) {
    console.error("[boutique] calcul du panier impossible :", e instanceof Error ? e.message : e);
    return { ok: false, code: "TECHNICAL", message: MESSAGES.technical };
  }
}

// ─── Références et expiration ───────────────────────────────────────────────

/** Référence lisible CMD-<année>-<numéro>, incrément atomique (ligne du compteur verrouillée jusqu'à la fin). */
async function nextReference(tx: Tx, year: number): Promise<string> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "reference_counters" ("prefix", "year", "value")
    VALUES (${ORDER_REFERENCE_PREFIX}, ${year}::int, 1)
    ON CONFLICT ("prefix", "year") DO UPDATE SET "value" = "reference_counters"."value" + 1
    RETURNING "value"`;
  const value = Number(rows[0]?.value);
  if (!Number.isInteger(value) || value < 1) throw new Error("Compteur de référence invalide");
  return formatOrderReference(year, value);
}

/**
 * Passe EXPIRED les commandes boutique PENDING_PAYMENT dont le délai de paiement est échu.
 * Aucun stock à rendre (il n'est retiré qu'au paiement). Une seule requête : atomique et idempotente
 * (une commande en cours de confirmation est verrouillée, puis ignorée si elle est devenue PAID).
 * Renvoie le nombre de commandes expirées. Exportée pour un futur cron.
 */
export async function releaseExpiredOrders(now: Date = new Date()): Promise<number> {
  return db.$executeRaw`
    UPDATE "orders" SET "status" = 'EXPIRED', "updatedAt" = now()
    WHERE "kind" = 'SHOP' AND "status" = 'PENDING_PAYMENT' AND "expiresAt" <= ${now}`;
}

async function releaseQuietly(now: Date) {
  try {
    await releaseExpiredOrders(now);
  } catch (e) {
    console.error("[boutique] expiration des commandes impossible :", e instanceof Error ? e.message : e);
  }
}
export { releaseQuietly as releaseExpiredOrdersQuietly };

// ─── Création ───────────────────────────────────────────────────────────────

/**
 * Enregistre une commande PENDING_PAYMENT. Ne lève jamais d'exception : renvoie { ok: false, code, … } en français.
 * Prix et stock revérifiés en base dans la transaction ; une variante à stock nul ou insuffisant est refusée
 * (OUT_OF_STOCK avec la liste des articles). Le stock N'EST PAS décrémenté ici (seulement au paiement confirmé).
 */
export async function submitOrderRequest(input: unknown, ctx: OrderRequestContext): Promise<InternalResult> {
  const now = ctx.now ?? new Date();
  if (isIpSaltMissingInProduction(process.env)) {
    console.error("[boutique] QUOTE_IP_SALT absent en production : commandes refusées. Définir cette variable chez l'hébergeur.");
    return failure("TECHNICAL", MESSAGES.technical);
  }
  const parsed = orderRequestSchema.safeParse(input);
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return failure("SPAM", MESSAGES.spam);
    return { ok: false, code: "VALIDATION", errors: fieldErrors(parsed.error.issues) };
  }
  const data = parsed.data;
  const elapsed = now.getTime() - data.startedAt;
  if (elapsed < MIN_FILL_MS || elapsed > 7 * 24 * 60 * 60 * 1000) return failure("SPAM", MESSAGES.spam);

  await releaseQuietly(now);
  const ipHash = hashIp(ctx.ip);
  const isDelivery = data.fulfillmentMode === "DELIVERY";
  const deliveryFee = ctx.deliveryFee !== undefined ? ctx.deliveryFee : deliveryFeeFromEnv();

  try {
    // Règle n° 7 (livraison) : la commune doit exister et être desservie.
    const zone = isDelivery
      ? await db.zone.findUnique({ where: { slug: data.zoneSlug as string }, select: { id: true, name: true, isServed: true } })
      : null;
    if (isDelivery && (!zone || !zone.isServed)) throw new OrderError("ZONE", MESSAGES.zone, "zoneSlug");

    const holdMinutes = ctx.holdMinutes ?? orderHoldMinutes();
    const expiresAt = orderExpiry(now, holdMinutes);
    const year = abidjanYear(now);

    const created = await db.$transaction(async (tx) => {
      // Verrous courts par IP, téléphone, email (toujours dans cet ordre) : deux envois simultanés ne contournent pas les limites.
      if (ipHash) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`order:ip:${ipHash}`}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`order:phone:${data.contactPhone}`}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`order:email:${data.contactEmail}`}))`;

      if (ipHash) {
        const byIp = await tx.order.count({ where: { kind: "SHOP", ipHash, createdAt: { gte: new Date(now.getTime() - IP_LIMIT.windowMs) } } });
        if (byIp >= IP_LIMIT.max) throw new OrderError("RATE_LIMIT", MESSAGES.ipLimit);
      }
      const byPhone = await tx.order.count({
        where: { kind: "SHOP", contactPhone: data.contactPhone, createdAt: { gte: new Date(now.getTime() - PHONE_LIMIT.windowMs) } },
      });
      if (byPhone >= PHONE_LIMIT.max) throw new OrderError("RATE_LIMIT", MESSAGES.phoneLimit);
      const byEmail = await tx.order.count({
        where: { kind: "SHOP", contactEmail: data.contactEmail, createdAt: { gte: new Date(now.getTime() - EMAIL_LIMIT.windowMs) } },
      });
      if (byEmail >= EMAIL_LIMIT.max) throw new OrderError("RATE_LIMIT", MESSAGES.emailLimit);

      // Règles n° 2 et 6 : prix et stock relus en base ; refus si une variante est retirée, en rupture ou insuffisante.
      const variants = await loadVariants(tx, data.items.map((i) => i.variantId));
      const problems: OutOfStockItem[] = [];
      const priced: { variantId: string; label: string; unitPrice: number; quantity: number }[] = [];
      let priceToConfirm = false;
      for (const item of data.items) {
        const v = variants.get(item.variantId);
        if (!v || !isSellable(v)) {
          problems.push({
            variantId: item.variantId,
            label: v ? labelOf(v) : null,
            requested: item.quantity,
            available: 0,
            reason: "REMOVED",
            message: v ? `« ${labelOf(v)} » n'est plus en vente.` : "Un article n'est plus en vente.",
          });
          continue;
        }
        const label = labelOf(v);
        if (stockOf(v) <= 0) {
          problems.push({ variantId: v.id, label, requested: item.quantity, available: 0, reason: "OUT_OF_STOCK", message: `« ${label} » est en rupture de stock.` });
        } else if (stockOf(v) < item.quantity) {
          const available = maxQuantityOf(stockOf(v));
          problems.push({
            variantId: v.id,
            label,
            requested: item.quantity,
            available,
            reason: "INSUFFICIENT",
            message: `« ${label} » : il n'en reste que ${available}.`,
          });
        } else {
          priceToConfirm ||= v.product.priceIsFrom;
          priced.push({ variantId: v.id, label, unitPrice: v.price, quantity: item.quantity });
        }
      }
      if (problems.length) throw new OrderError("OUT_OF_STOCK", MESSAGES.outOfStock, undefined, problems);

      const totals = computeOrderTotals(priced, data.fulfillmentMode, deliveryFee);
      const reference = await nextReference(tx, year);

      // Plafond global des accusés client (compté après le verrou du compteur : comptage exact).
      const recentClientAcks = await tx.notification.count({
        where: {
          channel: "EMAIL",
          createdAt: { gte: new Date(now.getTime() - CLIENT_ACK_WINDOW_MS) },
          AND: [{ meta: { path: ["type"], equals: "order" } }, { meta: { path: ["audience"], equals: "client" } }],
        },
      });
      const holdClientAck = recentClientAcks >= CLIENT_ACK_HOURLY_CAP;

      const order = await tx.order.create({
        data: {
          reference,
          kind: "SHOP",
          // Toujours en attente à la création, quel que soit ce qu'envoie le navigateur.
          status: "PENDING_PAYMENT",
          profileId: ctx.profileId,
          contactName: data.contactName,
          contactPhone: data.contactPhone,
          contactEmail: data.contactEmail,
          consentContact: data.consentContact,
          ipHash,
          subtotalAmount: totals.subtotal,
          deliveryFee: totals.deliveryFee,
          totalAmount: totals.totalAmount,
          currency: "XOF",
          priceToConfirm,
          fulfillmentMode: data.fulfillmentMode,
          deliveryAddress: isDelivery ? (data.address ?? null) : null,
          zoneId: zone?.id ?? null,
          // Prix à confirmer : pas de délai de paiement (la commande attend la réponse de l'entreprise).
          expiresAt: priceToConfirm ? null : expiresAt,
          items: {
            create: priced.map((p, i) => ({
              productVariantId: p.variantId,
              label: p.label,
              quantity: p.quantity,
              unitPrice: p.unitPrice,
              lineTotal: totals.lines[i]!.lineTotal,
            })),
          },
        },
        select: { id: true },
      });

      const summaryInput: OrderSummaryInput = {
        items: priced.map((p, i) => ({ label: p.label, quantity: p.quantity, unitPrice: p.unitPrice, lineTotal: totals.lines[i]!.lineTotal })),
        fulfillmentMode: data.fulfillmentMode,
        zoneName: zone?.name ?? null,
        address: isDelivery ? (data.address ?? null) : null,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        contactEmail: data.contactEmail,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        deliveryFeePending: totals.deliveryFeePending,
        totalAmount: totals.totalAmount,
        priceToConfirm,
        expiresAt: priceToConfirm ? null : expiresAt,
      };
      const meta = { type: "order", id: order.id, reference };
      const company = companyOrderEmail(summaryInput, reference, ctx.siteUrl);
      const client = clientOrderEmail(summaryInput, reference, { hasAccount: Boolean(ctx.profileId) });
      const companyNotif = await tx.notification.create({
        data: {
          profileId: null,
          channel: "EMAIL",
          recipient: companyNotificationEmail(),
          subject: company.subject,
          body: company.body,
          meta: { ...meta, audience: "company" },
        },
        select: { id: true },
      });
      const clientNotif = await tx.notification.create({
        data: {
          profileId: ctx.profileId,
          channel: "EMAIL",
          recipient: data.contactEmail,
          subject: client.subject,
          body: client.body,
          meta: { ...meta, audience: "client", ...(holdClientAck ? { held: "hourly-cap" } : {}) },
        },
        select: { id: true },
      });
      if (holdClientAck) console.warn(`[boutique] plafond horaire des accusés client atteint : accusé de ${reference} retenu.`);

      return {
        reference,
        totals,
        summaryInput,
        notificationIds: holdClientAck ? [companyNotif.id] : [companyNotif.id, clientNotif.id],
      };
    }, TX_OPTIONS);

    return {
      ok: true,
      reference: created.reference,
      status: "PENDING_PAYMENT",
      subtotal: created.totals.subtotal,
      deliveryFee: created.totals.deliveryFee,
      totalAmount: created.totals.totalAmount,
      deliveryFeePending: created.totals.deliveryFeePending,
      expiresAt: created.summaryInput.priceToConfirm ? null : expiresAt.toISOString(),
      priceToConfirm: Boolean(created.summaryInput.priceToConfirm),
      summary: buildOrderSummary(created.summaryInput, created.reference),
      notificationIds: created.notificationIds,
    };
  } catch (e) {
    if (e instanceof OrderError) return failure(e.code, e.userMessage, e.field, e.items);
    console.error("[boutique] enregistrement de la commande impossible :", e instanceof Error ? e.message : e);
    return failure("TECHNICAL", MESSAGES.technical);
  }
}

// ─── Paiement (webhook, étape 8), annulation, remise en stock ───────────────

type LockedOrder = {
  id: string;
  reference: string;
  kind: "PUB" | "SHOP" | "COURSE";
  status: OrderStatusValue;
  profileId: string | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  fulfillmentMode: FulfillmentModeValue | null;
  deliveryAddress: string | null;
  zoneId: string | null;
  subtotalAmount: number | null;
  deliveryFee: number | null;
  totalAmount: number;
  stockCommittedAt: Date | null;
  stockRestoredAt: Date | null;
};

/** Verrouille la commande jusqu'à la fin de la transaction (les autres opérations sur elle attendent). */
async function lockOrder(tx: Tx, orderId: string): Promise<LockedOrder | null> {
  const rows = await tx.$queryRaw<LockedOrder[]>`
    SELECT "id", "reference", "kind"::text AS "kind", "status"::text AS "status", "profileId"::text AS "profileId",
           "contactName", "contactPhone", "contactEmail", "fulfillmentMode"::text AS "fulfillmentMode",
           "deliveryAddress", "zoneId", "subtotalAmount", "deliveryFee", "totalAmount", "stockCommittedAt", "stockRestoredAt"
    FROM "orders" WHERE "id" = ${orderId}
    FOR UPDATE`;
  return rows[0] ?? null;
}

/** Lignes de la commande, triées par variante (ordre stable des verrous sur les variantes). */
function orderLines(tx: Tx, orderId: string) {
  return tx.orderItem.findMany({
    where: { orderId },
    orderBy: [{ productVariantId: "asc" }, { id: "asc" }],
    select: {
      id: true, productVariantId: true, label: true, quantity: true, unitPrice: true, lineTotal: true, stockSkipped: true,
      variant: { select: { product: { select: { unlimitedStock: true } } } },
    },
  });
}

export type StockShortage = { variantId: string | null; label: string; quantity: number };

export type OrderTransitionResult =
  | { ok: true; changed: boolean; status: OrderStatusValue; notificationIds: string[] }
  | {
      ok: false;
      /**
       * NOT_FOUND : commande inconnue ; CANCELLED : commande annulée (paiement à rembourser) ;
       * INSUFFICIENT_STOCK : stock insuffisant pour au moins une ligne, RIEN n'a été modifié (remboursement / alerte, étape 8) ;
       * PAID : commande déjà payée (utiliser restockOrder) ; NOT_PAID : rien à remettre en stock (utiliser cancelOrder).
       */
      reason: "NOT_FOUND" | "CANCELLED" | "INSUFFICIENT_STOCK" | "PAID" | "NOT_PAID";
      items?: StockShortage[];
    };

class InsufficientStock extends Error {
  constructor(readonly items: StockShortage[]) {
    super("INSUFFICIENT_STOCK");
  }
}

/**
 * Paiement confirmé (webhook signé, étape 8 ; ou l'entreprise à l'étape 10). Idempotent.
 * Dans UNE transaction : commande verrouillée ; déjà PAID/FULFILLED → aucun changement ; CANCELLED → refus ;
 * PENDING_PAYMENT ou EXPIRED → chaque variante est décrémentée par `stock = stock - q WHERE stock >= q`.
 * Si une seule ligne manque de stock, TOUT est annulé (rollback) → { ok: false, reason: "INSUFFICIENT_STOCK" }.
 * Sinon → PAID (paidAt, stockCommittedAt) + notifications PENDING client et entreprise : l'appelant les envoie
 * avec deliverNotifications(notificationIds).
 */
export async function confirmOrderPayment(orderId: string, opts: { now?: Date } = {}): Promise<OrderTransitionResult> {
  const now = opts.now ?? new Date();
  try {
    return await db.$transaction(async (tx): Promise<OrderTransitionResult> => {
      const order = await lockOrder(tx, orderId);
      if (!order) return { ok: false, reason: "NOT_FOUND" };
      if (order.status === "PAID" || order.status === "FULFILLED") {
        return { ok: true, changed: false, status: order.status, notificationIds: [] };
      }
      if (order.status === "CANCELLED") return { ok: false, reason: "CANCELLED" };

      const lines = await orderLines(tx, order.id);
      const shortages: StockShortage[] = [];
      let committed = 0;
      for (const line of lines) {
        if (!line.productVariantId) {
          // Variante supprimée depuis la commande : impossible de livrer cet article.
          if (order.kind === "SHOP") shortages.push({ variantId: null, label: line.label, quantity: line.quantity });
          continue;
        }
        // Stock illimité : rien à retirer ; on le note pour ne rien « remettre » en cas d'annulation.
        if (line.variant?.product.unlimitedStock) {
          await tx.orderItem.update({ where: { id: line.id }, data: { stockSkipped: true } });
          continue;
        }
        const updated = await tx.$executeRaw`
          UPDATE "product_variants" SET "stock" = "stock" - ${line.quantity}::int, "updatedAt" = now()
          WHERE "id" = ${line.productVariantId} AND "stock" >= ${line.quantity}::int`;
        if (updated !== 1) shortages.push({ variantId: line.productVariantId, label: line.label, quantity: line.quantity });
        else committed++;
      }
      // Annule toute la transaction (aucun stock retiré, statut inchangé).
      if (shortages.length) throw new InsufficientStock(shortages);

      await tx.order.update({
        where: { id: order.id },
        data: { status: "PAID", paidAt: now, ...(committed > 0 ? { stockCommittedAt: now } : {}) },
      });

      const zone = order.zoneId ? await tx.zone.findUnique({ where: { id: order.zoneId }, select: { name: true } }) : null;
      const mode = order.fulfillmentMode ?? "PICKUP";
      const summaryInput: OrderSummaryInput = {
        items: lines.map((l) => ({ label: l.label, quantity: l.quantity, unitPrice: l.unitPrice, lineTotal: l.lineTotal })),
        fulfillmentMode: mode,
        zoneName: zone?.name ?? null,
        address: order.deliveryAddress,
        contactName: order.contactName,
        contactPhone: order.contactPhone,
        contactEmail: order.contactEmail,
        subtotal: order.subtotalAmount ?? order.totalAmount,
        deliveryFee: order.deliveryFee,
        deliveryFeePending: mode === "DELIVERY" && order.deliveryFee === null,
        totalAmount: order.totalAmount,
      };
      const meta = { type: "order", id: order.id, reference: order.reference, event: "paid" };
      const company = companyOrderPaidEmail(summaryInput, order.reference);
      const ids: string[] = [];
      const companyNotif = await tx.notification.create({
        data: { profileId: null, channel: "EMAIL", recipient: companyNotificationEmail(), subject: company.subject, body: company.body, meta: { ...meta, audience: "company" } },
        select: { id: true },
      });
      ids.push(companyNotif.id);
      if (order.contactEmail) {
        const client = clientOrderPaidEmail(summaryInput, order.reference);
        const clientNotif = await tx.notification.create({
          data: { profileId: order.profileId, channel: "EMAIL", recipient: order.contactEmail, subject: client.subject, body: client.body, meta: { ...meta, audience: "client" } },
          select: { id: true },
        });
        ids.push(clientNotif.id);
      }
      return { ok: true, changed: true, status: "PAID", notificationIds: ids };
    }, TX_OPTIONS);
  } catch (e) {
    if (e instanceof InsufficientStock) return { ok: false, reason: "INSUFFICIENT_STOCK", items: e.items };
    throw e;
  }
}

/**
 * Annule une commande NON payée (PENDING_PAYMENT ou EXPIRED → CANCELLED) : aucun stock à rendre.
 * Idempotent (déjà CANCELLED → aucun changement). Commande payée → { reason: "PAID" } : utiliser restockOrder.
 */
export async function cancelOrder(orderId: string, opts: { now?: Date } = {}): Promise<OrderTransitionResult> {
  const now = opts.now ?? new Date();
  return db.$transaction(async (tx): Promise<OrderTransitionResult> => {
    const order = await lockOrder(tx, orderId);
    if (!order) return { ok: false, reason: "NOT_FOUND" };
    if (order.status === "CANCELLED") return { ok: true, changed: false, status: "CANCELLED", notificationIds: [] };
    if (order.status === "PAID" || order.status === "FULFILLED") return { ok: false, reason: "PAID" };
    await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED", cancelledAt: now } });
    return { ok: true, changed: true, status: "CANCELLED", notificationIds: [] };
  }, TX_OPTIONS);
}

/**
 * Annulation d'une commande déjà payée (étape 10, ou remboursement à l'étape 8) : → CANCELLED et stock remis.
 * Le stock n'est remis qu'UNE seule fois (stockRestoredAt), même si deux appels se croisent.
 * Commande non payée → { reason: "NOT_PAID" } : utiliser cancelOrder.
 */
export async function restockOrder(orderId: string, opts: { now?: Date } = {}): Promise<OrderTransitionResult> {
  const now = opts.now ?? new Date();
  return db.$transaction(async (tx): Promise<OrderTransitionResult> => {
    const order = await lockOrder(tx, orderId);
    if (!order) return { ok: false, reason: "NOT_FOUND" };
    if (order.stockRestoredAt) return { ok: true, changed: false, status: order.status, notificationIds: [] };
    if (order.status === "PENDING_PAYMENT" || order.status === "EXPIRED") return { ok: false, reason: "NOT_PAID" };
    if (order.status === "CANCELLED" && !order.stockCommittedAt) {
      return { ok: true, changed: false, status: "CANCELLED", notificationIds: [] };
    }
    if (order.stockCommittedAt) {
      for (const line of await orderLines(tx, order.id)) {
        // Variante supprimée entre-temps : rien à remettre.
        if (!line.productVariantId || line.stockSkipped) continue;
        await tx.$executeRaw`
          UPDATE "product_variants" SET "stock" = "stock" + ${line.quantity}::int, "updatedAt" = now()
          WHERE "id" = ${line.productVariantId}`;
      }
    }
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        ...(order.stockCommittedAt ? { stockRestoredAt: now } : {}),
      },
    });
    return { ok: true, changed: true, status: "CANCELLED", notificationIds: [] };
  }, TX_OPTIONS);
}

// ─── Rattachement des commandes invitées ────────────────────────────────────

/**
 * Rattache au compte les commandes passées sans compte avec la même adresse email (en minuscules),
 * uniquement si l'email du compte est confirmé dans Supabase Auth. Rattache aussi les emails client de ces commandes.
 * Jamais par téléphone. Renvoie le nombre de commandes rattachées.
 */
export async function attachGuestOrdersToProfile(profile: { id: string }): Promise<number> {
  const rows = await db.$queryRaw<{ email: string | null; confirmed: boolean }[]>`
    SELECT "email", ("email_confirmed_at" IS NOT NULL) AS "confirmed"
    FROM auth.users WHERE "id" = ${profile.id}::uuid`;
  const account = rows[0];
  if (!account?.confirmed || !account.email) return 0;
  const email = account.email.trim().toLowerCase();

  return db.$transaction(async (tx) => {
    const attached = await tx.order.updateManyAndReturn({
      where: { profileId: null, contactEmail: email, kind: "SHOP" },
      data: { profileId: profile.id },
      select: { id: true },
    });
    if (attached.length > 0) {
      await tx.notification.updateMany({
        where: {
          profileId: null,
          recipient: email,
          AND: [
            { meta: { path: ["type"], equals: "order" } },
            { meta: { path: ["audience"], equals: "client" } },
            { OR: attached.map((o) => ({ meta: { path: ["id"], equals: o.id } })) },
          ],
        },
        data: { profileId: profile.id },
      });
    }
    return attached.length;
  });
}
