// Paiement en ligne (étape 8) : lancement du paiement et traitement du webhook. Côté serveur uniquement.
// Volontairement SANS "use server" : point d'entrée navigateur = payments-actions.ts ; webhook = api/webhooks/paiement.
//
// Règles (CLAUDE.md §7) :
// - n° 1 et 2 : montant en entier FCFA TOUJOURS recalculé ici depuis la base (lignes de commande, prix de la formule,
//   prix validé du devis) ; rien n'est lu du navigateur à part « quoi payer » ;
// - n° 3 : un devis ne se paie qu'au statut ACCEPTED ;
// - n° 4 : un paiement n'est confirmé QUE par le webhook signé, après relecture de la transaction chez l'agrégateur
//   (statut, montant, devise) ; la page de retour ne fait que lire la base ; webhook idempotent ;
// - n° 5 : la place d'un cours en groupe reste bloquée pendant le paiement, puis est rendue en cas d'échec ou d'expiration ;
// - n° 6 : le stock n'est retiré qu'à la confirmation (confirmOrderPayment), jamais sous zéro ;
// - n° 8 : confirmation au client + notification à l'entreprise (créées PENDING, envoyées après la réponse).
//
// Données de l'agrégateur gardées dans Payment.rawWebhook (JSON, jamais affiché au client) :
//   { checkout: { sessionId, url, expiresAt, mode }, transactionId, events: [{ receivedAt, event, raw, transaction }],
//     review: { reason, at }, supersededAt, error }
// Ordre des verrous : objet payé (commande, ou créneau → réservation → commande, ou devis → commande), puis paiement.
// Le webhook verrouille d'abord le paiement seul (transaction courte), puis applique l'effet dans une autre transaction.
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { isPayableAmount } from "@/lib/payment/amount";
import { getPaymentProvider, paymentLinkSecret, paymentSessionMinutes } from "@/lib/payment/config";
import {
  clientPaymentFailedEmail,
  clientQuotePaidEmail,
  companyPaymentAlertEmail,
  companyQuotePaidEmail,
  type PaymentReviewReason,
} from "@/lib/payment/emails";
import { verifyPayToken, type PayTokenKind } from "@/lib/payment/pay-token";
import { generatePaymentReference, isPaymentReference } from "@/lib/payment/reference";
import type { PaymentProvider, ProviderTransaction, WebhookEvent } from "@/lib/payment/types";
import { PaymentProviderError } from "@/lib/payment/types";
import { payRequestSchema, type PayRequest } from "@/lib/payment/validation";
import { hashGuestToken } from "@/lib/quotes/guest-token";
import { parseInstantDetails } from "@/lib/quotes/instant-details";
import { clientInstantConfirmedEmail, companyInstantConfirmedEmail, type InstantEmailInfo } from "@/lib/quotes/instant-emails";
import { canTransition } from "@/lib/quotes/status";
import type { Prisma } from "@/generated/prisma/client";
import { confirmBookingPaymentTx, holdBookingForPayment, releaseBookingHoldTx } from "./bookings";
import { companyNotificationEmail } from "./notifications";
import { confirmOrderPayment } from "./orders";

type Tx = Prisma.TransactionClient;
const TX_OPTIONS = { timeout: 20_000, maxWait: 15_000 } as const;

/** Tentatives de paiement par objet (au-delà : contact WhatsApp). Borne aussi la durée totale de blocage d'une place. */
export const MAX_PAYMENT_ATTEMPTS = 5;
/** Marge après la fin de la page de paiement : un webhook un peu tardif retrouve encore la place bloquée. */
export const PAYMENT_GRACE_MINUTES = 10;
/** Une page de paiement encore ouverte est réutilisée s'il lui reste au moins 5 minutes. */
const REUSE_MIN_REMAINING_MS = 5 * 60_000;
/** Une tentative sans page (création en cours chez l'agrégateur) bloque un nouveau clic pendant 1 minute. */
const IN_PROGRESS_MS = 60_000;
const MAX_STORED_EVENTS = 20;
const RAW_BODY_MAX_STORED = 16_000;

// ─── Données JSON de l'agrégateur ───────────────────────────────────────────

type StoredRaw = {
  checkout?: { sessionId: string; url: string; expiresAt: string; mode: string };
  transactionId?: string;
  events?: unknown[];
  review?: { reason: PaymentReviewReason; at: string };
  extraTransactions?: string[];
  supersededAt?: string;
  error?: string;
};

function readRaw(value: unknown): StoredRaw {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as StoredRaw) : {};
}
const asJson = (raw: StoredRaw) => raw as Prisma.InputJsonValue;

// ─── Lancement d'un paiement ────────────────────────────────────────────────

export type StartPaymentErrorCode =
  | "VALIDATION"
  | "DISABLED"
  | "LOGIN_REQUIRED"
  | "NOT_FOUND"
  | "ALREADY_PAID"
  | "NOT_PAYABLE"
  | "EXPIRED"
  | "UNAVAILABLE"
  | "FULL"
  | "OUT_OF_STOCK"
  | "TOO_MANY_ATTEMPTS"
  | "IN_PROGRESS"
  | "PROVIDER"
  | "TECHNICAL";

export type StartPaymentResult =
  | { ok: true; checkoutUrl: string; paymentReference: string; amount: number }
  | { ok: false; code: StartPaymentErrorCode; message: string };

const MESSAGES: Record<StartPaymentErrorCode, string> = {
  VALIDATION: "Demande de paiement invalide. Rechargez la page et réessayez.",
  DISABLED: "Le paiement en ligne n'est pas encore disponible. Notre équipe vous contacte pour finaliser, ou écrivez-nous sur WhatsApp.",
  LOGIN_REQUIRED: "Connectez-vous au compte utilisé pour cette demande afin de la payer.",
  NOT_FOUND: "Nous ne retrouvons pas cet élément à payer. Vérifiez la référence ou écrivez-nous sur WhatsApp.",
  ALREADY_PAID: "Le paiement de cet élément est déjà enregistré.",
  NOT_PAYABLE: "Cet élément ne peut pas être payé en ligne pour le moment. Écrivez-nous sur WhatsApp.",
  EXPIRED: "Le délai pour payer est dépassé. Refaites votre demande, ou écrivez-nous sur WhatsApp.",
  UNAVAILABLE: "Ce créneau n'est plus disponible. Choisissez un autre créneau.",
  FULL: "Ce créneau est maintenant complet. Choisissez un autre créneau.",
  OUT_OF_STOCK: "Un article de votre commande n'est plus disponible en quantité suffisante. Écrivez-nous sur WhatsApp.",
  TOO_MANY_ATTEMPTS: "Trop de tentatives de paiement pour cet élément. Écrivez-nous sur WhatsApp pour finaliser.",
  IN_PROGRESS: "Votre page de paiement est en préparation. Patientez quelques secondes puis réessayez.",
  PROVIDER: "La plateforme de paiement ne répond pas pour le moment. Réessayez dans quelques minutes.",
  TECHNICAL: "Un problème technique a empêché le paiement. Réessayez dans un instant, ou écrivez-nous sur WhatsApp.",
};

class PayError extends Error {
  constructor(
    readonly code: StartPaymentErrorCode,
    readonly detail?: string,
  ) {
    super(code);
  }
}

const fail = (code: StartPaymentErrorCode, message = MESSAGES[code]): StartPaymentResult => ({ ok: false, code, message });

export type StartPaymentContext = {
  /** Compte connecté (session serveur), jamais lu du navigateur. */
  profileId: string | null;
  /** Adresse publique du site (pages de retour). */
  siteUrl: string;
  now?: Date;
  /** Pour les tests ; par défaut l'agrégateur configuré dans l'environnement (null = paiement désactivé). */
  provider?: PaymentProvider | null;
  /** Pour les tests ; par défaut PAYMENT_LINK_SECRET. */
  linkSecret?: string | null;
  /** Pour les tests ; par défaut PAYMENT_SESSION_MINUTES. */
  sessionMinutes?: number;
};

type PreparedTarget = {
  orderId: string;
  objectReference: string;
  amount: number;
  description: string;
  customer: { name: string; email: string; phone: string | null };
  /** Page de retour après paiement (défaut : /paiement/confirmation). */
  returnPath?: string;
};

/** Page de retour du devis instantané (/pub/devis) : numéro de réservation + récapitulatif. */
export const INSTANT_QUOTE_RETURN_PATH = "/pub/devis/confirmation";

type OwnerCheck = "OK" | "LOGIN" | "DENIED";

/** Constructeur de la vérification « c'est bien à lui » : compte connecté OU preuve signée remise à la création. */
function ownership(req: PayRequest, ctx: StartPaymentContext, linkSecret: string | null, now: Date) {
  return (rowProfileId: string | null, tokenKind: PayTokenKind, reference: string): OwnerCheck => {
    if (ctx.profileId && rowProfileId === ctx.profileId) return "OK";
    if (req.token && verifyPayToken(req.token, tokenKind, reference, linkSecret, now)) return "OK";
    return !ctx.profileId && !req.token ? "LOGIN" : "DENIED";
  };
}

function ensureOwner(check: OwnerCheck): void {
  if (check === "LOGIN") throw new PayError("LOGIN_REQUIRED");
  // Objet d'un autre client : même réponse qu'une référence inconnue (rien n'est révélé).
  if (check === "DENIED") throw new PayError("NOT_FOUND");
}

type LockedShopOrder = {
  id: string;
  reference: string;
  kind: string;
  status: string;
  profileId: string | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  totalAmount: number;
  deliveryFee: number | null;
  fulfillmentMode: string | null;
  expiresAt: Date | null;
  priceToConfirm: boolean;
};

/** Commande boutique : total relu en base (lignes figées à la commande + livraison), stock revérifié (sans le retirer). */
async function prepareShopOrder(tx: Tx, req: PayRequest, check: ReturnType<typeof ownership>, now: Date, holdUntil: Date): Promise<PreparedTarget> {
  const rows = await tx.$queryRaw<LockedShopOrder[]>`
    SELECT "id", "reference", "kind"::text AS "kind", "status"::text AS "status", "profileId"::text AS "profileId",
           "contactName", "contactPhone", "contactEmail", "totalAmount", "deliveryFee",
           "fulfillmentMode"::text AS "fulfillmentMode", "expiresAt", "priceToConfirm"
    FROM "orders" WHERE "reference" = ${req.reference} FOR UPDATE`;
  const o = rows[0];
  if (!o || o.kind !== "SHOP") throw new PayError("NOT_FOUND");
  ensureOwner(check(o.profileId, "order", o.reference));
  if (o.status === "PAID" || o.status === "FULFILLED") throw new PayError("ALREADY_PAID");
  if (o.status === "CANCELLED") throw new PayError("NOT_PAYABLE", "commande annulée");
  if (o.status === "EXPIRED" || (o.expiresAt && o.expiresAt <= now)) throw new PayError("EXPIRED");
  // Règle n° 3 : un prix « à partir de » n'est pas payable tant qu'il n'est pas confirmé.
  if (o.priceToConfirm) throw new PayError("NOT_PAYABLE", "prix à confirmer");
  if (o.fulfillmentMode === "DELIVERY" && o.deliveryFee === null) throw new PayError("NOT_PAYABLE", "frais de livraison à confirmer");
  if (!o.contactEmail) throw new PayError("NOT_PAYABLE", "email manquant");

  const lines = await tx.orderItem.findMany({
    where: { orderId: o.id },
    select: { quantity: true, unitPrice: true, lineTotal: true, variant: { select: { stock: true, isActive: true, product: { select: { isActive: true, unlimitedStock: true } } } } },
  });
  if (lines.length === 0) throw new PayError("TECHNICAL", "commande sans ligne");
  let subtotal = 0;
  for (const l of lines) {
    if (l.lineTotal !== l.quantity * l.unitPrice) throw new PayError("TECHNICAL", "ligne incohérente");
    // Règle n° 6 : on ne fait pas payer un article qui ne pourra pas être retiré du stock.
    if (!l.variant || !l.variant.isActive || !l.variant.product.isActive || (!l.variant.product.unlimitedStock && l.variant.stock < l.quantity)) throw new PayError("OUT_OF_STOCK");
    subtotal += l.lineTotal;
  }
  const amount = subtotal + (o.deliveryFee ?? 0);
  if (amount !== o.totalAmount) throw new PayError("TECHNICAL", `total incohérent (${amount} ≠ ${o.totalAmount})`);
  if (!isPayableAmount(amount)) throw new PayError("NOT_PAYABLE", "montant hors bornes");
  // La commande ne doit pas expirer pendant que le client paie.
  await tx.$executeRaw`UPDATE "orders" SET "expiresAt" = GREATEST(COALESCE("expiresAt", ${holdUntil}), ${holdUntil}), "updatedAt" = now() WHERE "id" = ${o.id}`;
  return {
    orderId: o.id,
    objectReference: o.reference,
    amount,
    description: `Commande ${o.reference}`,
    customer: { name: o.contactName, email: o.contactEmail, phone: o.contactPhone },
  };
}

type LockedOrderLite = { id: string; status: string; totalAmount: number };

async function lockOrderById(tx: Tx, id: string): Promise<LockedOrderLite | null> {
  const rows = await tx.$queryRaw<LockedOrderLite[]>`
    SELECT "id", "status"::text AS "status", "totalAmount" FROM "orders" WHERE "id" = ${id} FOR UPDATE`;
  return rows[0] ?? null;
}

/** Remet la commande « conteneur » (cours, devis) en attente au bon montant. Refus si elle est déjà payée. */
async function refreshContainerOrder(tx: Tx, order: LockedOrderLite, amount: number, expiresAt: Date | null): Promise<void> {
  if (order.status === "PAID" || order.status === "FULFILLED") throw new PayError("ALREADY_PAID");
  await tx.order.update({ where: { id: order.id }, data: { status: "PENDING_PAYMENT", totalAmount: amount, expiresAt, cancelledAt: null } });
}

/** Réservation de cours en groupe : prix de la formule relu en base ; place bloquée (ou reprise) jusqu'à holdUntil. */
async function prepareBooking(tx: Tx, req: PayRequest, check: ReturnType<typeof ownership>, now: Date, holdUntil: Date): Promise<PreparedTarget> {
  const head = await tx.booking.findUnique({ where: { reference: req.reference }, select: { id: true } });
  if (!head) throw new PayError("NOT_FOUND");
  let owner: OwnerCheck = "DENIED";
  const hold = await holdBookingForPayment(tx, head.id, {
    now,
    holdUntil,
    isOwner: (b) => (owner = check(b.profileId, "booking", req.reference)) === "OK",
  });
  if (!hold.ok) {
    if (hold.code === "NOT_FOUND") ensureOwner(owner);
    const map = { NOT_FOUND: "NOT_FOUND", NOT_PAYABLE: "NOT_PAYABLE", CONFIRMED: "ALREADY_PAID", CANCELLED: "NOT_PAYABLE", FULL: "FULL", UNAVAILABLE: "UNAVAILABLE", DUPLICATE: "UNAVAILABLE" } as const;
    throw new PayError(map[hold.code], hold.code);
  }
  if (!hold.contactEmail) throw new PayError("NOT_PAYABLE", "email manquant");

  let orderId = hold.orderId;
  if (orderId) {
    const order = await lockOrderById(tx, orderId);
    if (!order) throw new PayError("TECHNICAL", "commande de la réservation introuvable");
    await refreshContainerOrder(tx, order, hold.price, hold.holdExpiresAt);
  } else {
    const order = await tx.order.create({
      data: {
        reference: hold.reference,
        kind: "COURSE",
        status: "PENDING_PAYMENT",
        profileId: hold.profileId,
        contactName: hold.contactName,
        contactPhone: hold.contactPhone,
        contactEmail: hold.contactEmail,
        totalAmount: hold.price,
        currency: "XOF",
        zoneId: hold.zoneId,
        expiresAt: hold.holdExpiresAt,
        items: { create: [{ label: hold.courseName, quantity: 1, unitPrice: hold.price, lineTotal: hold.price }] },
      },
      select: { id: true },
    });
    await tx.booking.update({ where: { id: hold.bookingId }, data: { orderId: order.id } });
    orderId = order.id;
  }
  return {
    orderId,
    objectReference: hold.reference,
    amount: hold.price,
    description: `Cours de roller — ${hold.courseName} (${hold.reference})`,
    customer: { name: hold.contactName, email: hold.contactEmail, phone: hold.contactPhone },
  };
}

type LockedQuote = {
  id: string;
  reference: string;
  status: string;
  profileId: string | null;
  guestTokenHash: string | null;
  pricedAmount: number | null;
  depositAmount: number | null;
  source: string;
  validUntil: Date | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  serviceName: string | null;
};

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Devis : payable seulement au statut ACCEPTED (règle n° 3), au prix validé par l'entreprise — ou, pour le devis
 * instantané, au prix calculé par le serveur à la création. Si un acompte est enregistré, seul l'acompte se paie.
 */
async function prepareQuote(tx: Tx, req: PayRequest, ctx: StartPaymentContext, now: Date): Promise<PreparedTarget> {
  const rows = await tx.$queryRaw<LockedQuote[]>`
    SELECT q."id", q."reference", q."status"::text AS "status", q."profileId"::text AS "profileId", q."guestTokenHash",
           q."pricedAmount", q."depositAmount", q."source", q."validUntil", q."contactName", q."contactPhone", q."contactEmail", s."name" AS "serviceName"
    FROM "quotes" q LEFT JOIN "services" s ON s."id" = q."serviceId"
    WHERE q."reference" = ${req.reference}
    FOR UPDATE OF q`;
  const q = rows[0];
  if (!q) throw new PayError("NOT_FOUND");
  const byAccount = Boolean(ctx.profileId && q.profileId === ctx.profileId);
  const byToken = Boolean(req.token && q.guestTokenHash && sameHash(hashGuestToken(req.token), q.guestTokenHash));
  if (!byAccount && !byToken) ensureOwner(!ctx.profileId && !req.token ? "LOGIN" : "DENIED");
  if (q.status === "PAID" || q.status === "CONFIRMED") throw new PayError("ALREADY_PAID");
  if (q.status !== "ACCEPTED") throw new PayError("NOT_PAYABLE", `devis au statut ${q.status}`);
  if (q.validUntil && q.validUntil <= now) throw new PayError("EXPIRED");
  if (!isPayableAmount(q.pricedAmount)) throw new PayError("NOT_PAYABLE", "prix du devis absent");
  if (!q.contactEmail) throw new PayError("NOT_PAYABLE", "email manquant");
  // Acompte (devis instantané : 30 % du prix final, calculé et enregistré par le serveur) ; sinon prix total.
  const deposit = q.depositAmount;
  const amount = isPayableAmount(deposit) && deposit <= q.pricedAmount ? deposit : q.pricedAmount;
  const isDeposit = amount !== q.pricedAmount;
  const label = `${isDeposit ? "Acompte — devis" : "Devis"} ${q.reference}`;

  const existing = await tx.$queryRaw<LockedOrderLite[]>`
    SELECT "id", "status"::text AS "status", "totalAmount" FROM "orders" WHERE "quoteId" = ${q.id} FOR UPDATE`;
  let orderId: string;
  if (existing[0]) {
    await refreshContainerOrder(tx, existing[0], amount, q.validUntil);
    orderId = existing[0].id;
  } else {
    const order = await tx.order.create({
      data: {
        reference: q.reference,
        kind: "PUB",
        status: "PENDING_PAYMENT",
        quoteId: q.id,
        profileId: q.profileId,
        contactName: q.contactName,
        contactPhone: q.contactPhone,
        contactEmail: q.contactEmail,
        totalAmount: amount,
        currency: "XOF",
        expiresAt: q.validUntil,
        items: { create: [{ label: q.serviceName ? `${label} — ${q.serviceName}` : label, quantity: 1, unitPrice: amount, lineTotal: amount }] },
      },
      select: { id: true },
    });
    orderId = order.id;
  }
  return {
    orderId,
    objectReference: q.reference,
    amount,
    description: `${label}${q.serviceName ? ` — ${q.serviceName}` : ""}`,
    customer: { name: q.contactName, email: q.contactEmail, phone: q.contactPhone },
    ...(q.source === "INSTANT" ? { returnPath: INSTANT_QUOTE_RETURN_PATH } : {}),
  };
}

type Planned =
  | { kind: "reuse"; checkoutUrl: string; paymentReference: string; amount: number }
  | { kind: "create"; paymentId: string; paymentReference: string; target: PreparedTarget; cancelSessionId: string | null };

/**
 * Lance (ou reprend) le paiement d'une commande boutique, d'une réservation de cours en groupe ou d'un devis accepté.
 * Ne lève jamais d'exception : { ok: true, checkoutUrl } (page hébergée de l'agrégateur) ou { ok: false, code, message }.
 * Le paiement est créé PENDING ; il ne sera confirmé que par le webhook signé.
 */
export async function startPayment(input: unknown, ctx: StartPaymentContext): Promise<StartPaymentResult> {
  const now = ctx.now ?? new Date();
  const parsed = payRequestSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION");
  const req = parsed.data;
  const provider = ctx.provider !== undefined ? ctx.provider : getPaymentProvider();
  if (!provider) return fail("DISABLED");
  // Ni compte ni preuve : réponse identique que la référence existe ou non (rien n'est révélé).
  if (!ctx.profileId && !req.token) return fail("LOGIN_REQUIRED");
  if (!/^https?:\/\//.test(ctx.siteUrl)) {
    console.error("[paiement] NEXT_PUBLIC_SITE_URL absent ou invalide : impossible de construire la page de retour.");
    return fail("TECHNICAL");
  }
  const minutes = ctx.sessionMinutes ?? paymentSessionMinutes();
  const sessionExpiresAt = new Date(now.getTime() + minutes * 60_000);
  const holdUntil = new Date(sessionExpiresAt.getTime() + PAYMENT_GRACE_MINUTES * 60_000);
  const check = ownership(req, ctx, ctx.linkSecret !== undefined ? ctx.linkSecret : paymentLinkSecret(), now);

  await expireStalePaymentsQuietly(now, minutes);

  let planned: Planned;
  try {
    planned = await db.$transaction(async (tx): Promise<Planned> => {
      const target =
        req.kind === "order"
          ? await prepareShopOrder(tx, req, check, now, holdUntil)
          : req.kind === "booking"
            ? await prepareBooking(tx, req, check, now, holdUntil)
            : await prepareQuote(tx, req, ctx, now);

      // La commande est verrouillée : deux clics simultanés passent l'un après l'autre ici.
      const previous = await tx.payment.findMany({
        where: { orderId: target.orderId },
        orderBy: { createdAt: "desc" },
        select: { id: true, reference: true, status: true, amount: true, createdAt: true, rawWebhook: true },
      });
      if (previous.some((p) => p.status === "SUCCEEDED")) throw new PayError("ALREADY_PAID");
      let cancelSessionId: string | null = null;
      const pending = previous.find((p) => p.status === "PENDING");
      if (pending) {
        const raw = readRaw(pending.rawWebhook);
        const remaining = raw.checkout ? new Date(raw.checkout.expiresAt).getTime() - now.getTime() : 0;
        if (raw.checkout && pending.amount === target.amount && remaining >= REUSE_MIN_REMAINING_MS) {
          return { kind: "reuse", checkoutUrl: raw.checkout.url, paymentReference: pending.reference, amount: pending.amount };
        }
        if (!raw.checkout && now.getTime() - pending.createdAt.getTime() < IN_PROGRESS_MS) throw new PayError("IN_PROGRESS");
        // Ancienne page (bientôt expirée ou montant changé) : remplacée. Un paiement tardif sur elle reste traité.
        await tx.payment.update({
          where: { id: pending.id },
          data: { status: "CANCELLED", rawWebhook: asJson({ ...raw, supersededAt: now.toISOString() }) },
        });
        cancelSessionId = raw.checkout?.sessionId ?? null;
      }
      if (previous.length >= MAX_PAYMENT_ATTEMPTS) throw new PayError("TOO_MANY_ATTEMPTS");

      const paymentReference = generatePaymentReference();
      const payment = await tx.payment.create({
        data: { orderId: target.orderId, provider: provider.id, reference: paymentReference, amount: target.amount, currency: "XOF", status: "PENDING" },
        select: { id: true },
      });
      return { kind: "create", paymentId: payment.id, paymentReference, target, cancelSessionId };
    }, TX_OPTIONS);
  } catch (e) {
    if (e instanceof PayError) {
      if (e.code === "TECHNICAL") console.error(`[paiement] ${req.kind} ${req.reference} : ${e.detail ?? "erreur"}`);
      return fail(e.code);
    }
    console.error("[paiement] préparation impossible :", e instanceof Error ? e.message : e);
    return fail("TECHNICAL");
  }

  if (planned.kind === "reuse") {
    return { ok: true, checkoutUrl: planned.checkoutUrl, paymentReference: planned.paymentReference, amount: planned.amount };
  }

  if (planned.cancelSessionId) await provider.cancelCheckout(planned.cancelSessionId).catch(() => undefined);

  const { target, paymentReference, paymentId } = planned;
  try {
    const session = await provider.createCheckout({
      paymentReference,
      amount: target.amount,
      currency: "XOF",
      description: target.description,
      customer: target.customer,
      returnUrl: `${ctx.siteUrl.replace(/\/+$/, "")}${target.returnPath ?? "/paiement/confirmation"}?ref=${encodeURIComponent(paymentReference)}`,
      expiresAt: sessionExpiresAt,
    });
    const raw: StoredRaw = { checkout: { sessionId: session.sessionId, url: session.checkoutUrl, expiresAt: sessionExpiresAt.toISOString(), mode: provider.mode } };
    // Seulement si le paiement est toujours en attente (un webhook très rapide aurait déjà pu le traiter).
    await db.$executeRaw`
      UPDATE "payments" SET "rawWebhook" = COALESCE("rawWebhook", '{}'::jsonb) || ${JSON.stringify(raw)}::jsonb, "updatedAt" = now()
      WHERE "id" = ${paymentId}`;
    return { ok: true, checkoutUrl: session.checkoutUrl, paymentReference, amount: target.amount };
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 300) : "Erreur inconnue";
    console.error(`[paiement] création de la page de paiement impossible (${paymentReference}) :`, message);
    await db.payment
      .updateMany({ where: { id: paymentId, status: "PENDING" }, data: { status: "FAILED", rawWebhook: asJson({ error: message }) } })
      .catch(() => undefined);
    return fail(e instanceof PaymentProviderError ? "PROVIDER" : "TECHNICAL");
  }
}

// ─── Expiration ─────────────────────────────────────────────────────────────

/**
 * Passe EXPIRED les paiements PENDING plus vieux que la page de paiement + la marge. Idempotent.
 * Les places de cours bloquées expirent d'elles-mêmes (releaseExpiredHolds, d'après holdExpiresAt).
 * Un paiement confirmé plus tard par l'agrégateur reste accepté (voir le webhook). Renvoie le nombre de paiements expirés.
 */
export async function expireStalePayments(now: Date = new Date(), sessionMinutes: number = paymentSessionMinutes()): Promise<number> {
  const limit = new Date(now.getTime() - (sessionMinutes + PAYMENT_GRACE_MINUTES) * 60_000);
  return db.$executeRaw`
    UPDATE "payments" SET "status" = 'EXPIRED', "updatedAt" = now()
    WHERE "status" = 'PENDING' AND "createdAt" <= ${limit}`;
}

async function expireStalePaymentsQuietly(now: Date, minutes?: number): Promise<void> {
  try {
    await expireStalePayments(now, minutes);
  } catch (e) {
    console.error("[paiement] expiration des paiements impossible :", e instanceof Error ? e.message : e);
  }
}

// ─── Webhook ────────────────────────────────────────────────────────────────

export type WebhookOutcome = { status: number; body: Record<string, unknown>; notificationIds: string[] };

const reply = (status: number, body: Record<string, unknown>, notificationIds: string[] = []): WebhookOutcome => ({ status, body, notificationIds });

type LockedPayment = {
  id: string;
  reference: string;
  status: "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "EXPIRED";
  amount: number;
  currency: string;
  providerTransactionId: string | null;
  method: string | null;
  rawWebhook: unknown;
  orderId: string;
  orderReference: string;
};

async function lockPayment(tx: Tx, id: string): Promise<LockedPayment | null> {
  const rows = await tx.$queryRaw<LockedPayment[]>`
    SELECT p."id", p."reference", p."status"::text AS "status", p."amount", p."currency", p."providerTransactionId", p."method",
           p."rawWebhook", p."orderId", o."reference" AS "orderReference"
    FROM "payments" p JOIN "orders" o ON o."id" = p."orderId"
    WHERE p."id" = ${id}
    FOR UPDATE OF p`;
  return rows[0] ?? null;
}

/** Alerte interne (une seule fois par paiement) : enregistre le motif et crée l'email à l'entreprise. */
async function flagReviewTx(tx: Tx, p: LockedPayment, raw: StoredRaw, reason: PaymentReviewReason, now: Date, transactionId: string | null): Promise<string[]> {
  if (raw.review) return [];
  raw.review = { reason, at: now.toISOString() };
  const alert = companyPaymentAlertEmail({ reason, paymentReference: p.reference, objectReference: p.orderReference, amount: p.amount, providerTransactionId: transactionId });
  const n = await tx.notification.create({
    data: {
      profileId: null,
      channel: "EMAIL",
      recipient: companyNotificationEmail(),
      subject: alert.subject,
      body: alert.body,
      meta: { type: "payment", id: p.id, reference: p.reference, event: "review", reason, audience: "company" },
    },
    select: { id: true },
  });
  console.warn(`[paiement] ${p.reference} à vérifier : ${reason}`);
  return [n.id];
}

async function flagReview(paymentId: string, reason: PaymentReviewReason, now: Date): Promise<string[]> {
  return db.$transaction(async (tx) => {
    const p = await lockPayment(tx, paymentId);
    if (!p) return [];
    const raw = readRaw(p.rawWebhook);
    const ids = await flagReviewTx(tx, p, raw, reason, now, p.providerTransactionId);
    if (ids.length) await tx.payment.update({ where: { id: p.id }, data: { rawWebhook: asJson(raw) } });
    return ids;
  }, TX_OPTIONS);
}

type Recorded = { outcome: "SUCCEEDED" | "FAILED" | "CANCELLED" | "REJECTED" | "NOOP"; changed: boolean; notificationIds: string[] };

/**
 * Transaction n° 1 du webhook : verrouille le paiement, contrôle montant + devise, enregistre l'événement brut
 * et change le statut UNE seule fois. Un statut déjà traité ne change rien (idempotent).
 */
async function recordOutcome(paymentId: string, t: ProviderTransaction, event: WebhookEvent, eventRecord: Record<string, unknown>, now: Date): Promise<Recorded> {
  return db.$transaction(async (tx): Promise<Recorded> => {
    const p = await lockPayment(tx, paymentId);
    if (!p) return { outcome: "NOOP", changed: false, notificationIds: [] };
    const raw = readRaw(p.rawWebhook);
    raw.events = [...(raw.events ?? []), eventRecord].slice(-MAX_STORED_EVENTS);
    const save = (data: Prisma.PaymentUpdateInput = {}) => tx.payment.update({ where: { id: p.id }, data: { ...data, rawWebhook: asJson(raw) } });

    if (t.status === "SUCCEEDED") {
      // Montant et devise : relus chez l'agrégateur ET annoncés par le webhook, tous égaux au montant attendu.
      const amountOk =
        p.currency === "XOF" &&
        t.amount === p.amount &&
        t.currency === "XOF" &&
        (event.amount === null || event.amount === p.amount) &&
        (event.currency === null || event.currency === "XOF");
      if (!amountOk) {
        const ids = await flagReviewTx(tx, p, raw, "AMOUNT_MISMATCH", now, t.id);
        if (p.status === "SUCCEEDED") {
          await save();
          return { outcome: "REJECTED", changed: false, notificationIds: ids };
        }
        await save({ status: "FAILED" });
        return { outcome: "REJECTED", changed: p.status !== "FAILED", notificationIds: ids };
      }
      if (p.status === "SUCCEEDED") {
        let ids: string[] = [];
        if (p.providerTransactionId && p.providerTransactionId !== t.id && !(raw.extraTransactions ?? []).includes(t.id)) {
          // Deuxième transaction réussie pour le même paiement : à rembourser.
          raw.extraTransactions = [...(raw.extraTransactions ?? []), t.id];
          ids = await flagReviewTx(tx, p, raw, "DOUBLE_PAYMENT", now, t.id);
        }
        await save();
        return { outcome: "SUCCEEDED", changed: false, notificationIds: ids };
      }
      // PENDING, ou échec/annulation/expiration précédents : l'agrégateur fait foi, l'argent est reçu.
      raw.transactionId = t.id;
      await save({ status: "SUCCEEDED", confirmedAt: now, providerTransactionId: t.id, method: event.method ?? t.method ?? p.method });
      return { outcome: "SUCCEEDED", changed: true, notificationIds: [] };
    }

    if (t.status === "FAILED" || t.status === "CANCELLED") {
      if (p.status !== "PENDING") {
        // Déjà traité (ou déjà payé) : un échec tardif ne défait rien.
        await save();
        return { outcome: "NOOP", changed: false, notificationIds: [] };
      }
      raw.transactionId ??= t.id;
      await save({
        status: t.status,
        ...(p.providerTransactionId ? {} : { providerTransactionId: t.id }),
        method: event.method ?? p.method,
      });
      return { outcome: t.status, changed: true, notificationIds: [] };
    }

    await save();
    return { outcome: "NOOP", changed: false, notificationIds: [] };
  }, TX_OPTIONS);
}

type PaymentContext = {
  id: string;
  reference: string;
  status: string;
  amount: number;
  confirmedAt: Date | null;
  order: {
    id: string;
    kind: "PUB" | "SHOP" | "COURSE";
    reference: string;
    status: string;
    quoteId: string | null;
    profileId: string | null;
    contactName: string;
    contactEmail: string | null;
  };
};

function loadPaymentContext(paymentId: string): Promise<PaymentContext | null> {
  return db.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      reference: true,
      status: true,
      amount: true,
      confirmedAt: true,
      order: { select: { id: true, kind: true, reference: true, status: true, quoteId: true, profileId: true, contactName: true, contactEmail: true } },
    },
  });
}

/**
 * Devis ACCEPTED → PAID (prix total) ou → CONFIRMED (devis instantané : acompte payé = réservation confirmée),
 * et sa commande PAID, avec les notifications client + entreprise (idempotent).
 */
async function confirmQuotePaymentTx(tx: Tx, ctx: PaymentContext, now: Date): Promise<{ ok: true; notificationIds: string[] } | { ok: false }> {
  const quoteId = ctx.order.quoteId;
  if (!quoteId) return { ok: false };
  const rows = await tx.$queryRaw<{ id: string; reference: string; status: string; profileId: string | null; contactName: string; contactEmail: string | null; serviceName: string | null; source: string }[]>`
    SELECT q."id", q."reference", q."status"::text AS "status", q."profileId"::text AS "profileId", q."contactName", q."contactEmail", s."name" AS "serviceName", q."source"
    FROM "quotes" q LEFT JOIN "services" s ON s."id" = q."serviceId"
    WHERE q."id" = ${quoteId} FOR UPDATE OF q`;
  const q = rows[0];
  if (!q) return { ok: false };
  const order = await lockOrderById(tx, ctx.order.id);
  if (!order) return { ok: false };
  if (q.status === "PAID" || q.status === "CONFIRMED") {
    if (order.status !== "PAID") await tx.order.update({ where: { id: order.id }, data: { status: "PAID", paidAt: now } });
    return { ok: true, notificationIds: [] };
  }
  const target = q.source === "INSTANT" ? "CONFIRMED" : "PAID";
  if (!canTransition(q.status as "ACCEPTED", target, "webhook")) return { ok: false };
  await tx.quote.update({ where: { id: q.id }, data: { status: target, paidAt: now } });
  await tx.order.update({ where: { id: order.id }, data: { status: "PAID", paidAt: now } });
  if (target === "CONFIRMED") return { ok: true, notificationIds: await notifyInstantConfirmedTx(tx, q.id, ctx) };

  const info = { quoteReference: q.reference, paymentReference: ctx.reference, contactName: q.contactName, serviceName: q.serviceName, amount: ctx.amount };
  const meta = { type: "quote", id: q.id, reference: q.reference, event: "paid" };
  const company = companyQuotePaidEmail(info);
  const ids: string[] = [];
  const c = await tx.notification.create({
    data: { profileId: null, channel: "EMAIL", recipient: companyNotificationEmail(), subject: company.subject, body: company.body, meta: { ...meta, audience: "company" } },
    select: { id: true },
  });
  ids.push(c.id);
  if (q.contactEmail) {
    const client = clientQuotePaidEmail(info);
    const n = await tx.notification.create({
      data: { profileId: q.profileId, channel: "EMAIL", recipient: q.contactEmail, subject: client.subject, body: client.body, meta: { ...meta, audience: "client" } },
      select: { id: true },
    });
    ids.push(n.id);
  }
  return { ok: true, notificationIds: ids };
}

/** Emails « réservation confirmée » du devis instantané (client + entreprise), avec tout le détail. */
async function notifyInstantConfirmedTx(tx: Tx, quoteId: string, ctx: PaymentContext): Promise<string[]> {
  const row = await tx.quote.findUnique({
    where: { id: quoteId },
    select: {
      id: true, reference: true, profileId: true, options: true, otherLocation: true, desiredDate: true, message: true,
      contactName: true, contactPhone: true, contactEmail: true,
      zones: { orderBy: { zone: { sortOrder: "asc" } }, select: { quartiers: true, zone: { select: { name: true } } } },
    },
  });
  const details = row ? parseInstantDetails(row.options) : null;
  if (!row || !details || !row.contactEmail) return [];
  const info: InstantEmailInfo = {
    reference: row.reference,
    details,
    zones: row.zones.map((z) => (z.quartiers.length ? `${z.zone.name} (${z.quartiers.join(", ")})` : z.zone.name)),
    otherLocation: row.otherLocation,
    desiredDate: row.desiredDate,
    message: row.message || null,
    contactName: row.contactName,
    contactPhone: row.contactPhone,
    contactEmail: row.contactEmail,
  };
  const meta = { type: "quote", id: row.id, reference: row.reference, event: "confirmed" };
  const company = companyInstantConfirmedEmail(info, ctx.reference, ctx.amount);
  const client = clientInstantConfirmedEmail(info, ctx.reference);
  const c = await tx.notification.create({
    data: { profileId: null, channel: "EMAIL", recipient: companyNotificationEmail(), subject: company.subject, body: company.body, meta: { ...meta, audience: "company" } },
    select: { id: true },
  });
  const n = await tx.notification.create({
    data: { profileId: row.profileId, channel: "EMAIL", recipient: row.contactEmail, subject: client.subject, body: client.body, meta: { ...meta, audience: "client" } },
    select: { id: true },
  });
  return [c.id, n.id];
}

/**
 * Transaction n° 2 : effet métier d'un paiement réussi. Idempotent (rejouable sans double effet) :
 * stock retiré une fois (boutique), place confirmée (cours), devis payé. Problème → alerte à l'entreprise.
 */
async function applySuccess(paymentId: string, now: Date): Promise<string[]> {
  const ctx = await loadPaymentContext(paymentId);
  if (!ctx || ctx.status !== "SUCCEEDED") return [];

  // Un autre paiement réussi avant celui-ci pour le même objet : celui-ci est un doublon.
  const earlier = await db.payment.count({
    where: {
      orderId: ctx.order.id,
      status: "SUCCEEDED",
      id: { not: ctx.id },
      OR: [{ confirmedAt: { lt: ctx.confirmedAt ?? now } }, { confirmedAt: ctx.confirmedAt ?? now, id: { lt: ctx.id } }],
    },
  });
  if (earlier > 0) return flagReview(ctx.id, "DOUBLE_PAYMENT", now);

  if (ctx.order.kind === "SHOP") {
    const r = await confirmOrderPayment(ctx.order.id, { now });
    if (r.ok) return r.notificationIds;
    const reason: PaymentReviewReason = r.reason === "INSUFFICIENT_STOCK" ? "INSUFFICIENT_STOCK" : r.reason === "CANCELLED" ? "ORDER_CANCELLED" : "TARGET_NOT_FOUND";
    return flagReview(ctx.id, reason, now);
  }

  if (ctx.order.kind === "COURSE") {
    const result = await db.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({ where: { orderId: ctx.order.id }, select: { id: true } });
      if (!booking) return { ok: false as const, reason: "TARGET_NOT_FOUND" as const };
      const r = await confirmBookingPaymentTx(tx, booking.id, now);
      if (!r.ok) return { ok: false as const, reason: "SEAT_UNAVAILABLE" as const };
      const order = await lockOrderById(tx, ctx.order.id);
      if (order && order.status !== "PAID") await tx.order.update({ where: { id: order.id }, data: { status: "PAID", paidAt: now } });
      return { ok: true as const, ids: r.notificationIds };
    }, TX_OPTIONS);
    return result.ok ? result.ids : flagReview(ctx.id, result.reason, now);
  }

  const r = await db.$transaction((tx) => confirmQuotePaymentTx(tx, ctx, now), TX_OPTIONS);
  return r.ok ? r.notificationIds : flagReview(ctx.id, ctx.order.quoteId ? "QUOTE_NOT_PAYABLE" : "TARGET_NOT_FOUND", now);
}

/** Effet d'un échec/annulation (une seule fois) : place de cours rendue, email « paiement non abouti » au client. */
async function applyFailure(paymentId: string): Promise<string[]> {
  const ctx = await loadPaymentContext(paymentId);
  if (!ctx) return [];
  if (ctx.order.kind === "COURSE") {
    // Le client a peut-être déjà relancé un autre paiement : on garde alors sa place.
    const otherPending = await db.payment.count({ where: { orderId: ctx.order.id, status: "PENDING", id: { not: ctx.id } } });
    if (otherPending === 0) {
      await db.$transaction(async (tx) => {
        const booking = await tx.booking.findFirst({ where: { orderId: ctx.order.id }, select: { id: true } });
        if (booking) await releaseBookingHoldTx(tx, booking.id);
      }, TX_OPTIONS);
    }
  }
  if (!ctx.order.contactEmail) return [];
  const mail = clientPaymentFailedEmail({ objectReference: ctx.order.reference, paymentReference: ctx.reference, contactName: ctx.order.contactName });
  const n = await db.notification.create({
    data: {
      profileId: ctx.order.profileId,
      channel: "EMAIL",
      recipient: ctx.order.contactEmail,
      subject: mail.subject,
      body: mail.body,
      meta: { type: "payment", id: ctx.id, reference: ctx.reference, event: "failed", audience: "client" },
    },
    select: { id: true },
  });
  return [n.id];
}

export type WebhookRequestInput = {
  rawBody: Buffer;
  headers: Headers;
  now?: Date;
  /** Pour les tests ; par défaut l'agrégateur configuré (null = paiement désactivé → refus). */
  provider?: PaymentProvider | null;
};

/**
 * Traite un webhook de l'agrégateur. Ordre : signature sur le corps brut → lecture de l'événement → relecture de la
 * transaction chez l'agrégateur → paiement retrouvé par notre référence → contrôle montant/devise → statut changé
 * une seule fois → effet métier idempotent. Codes HTTP : 200 traité/ignoré, 400 illisible, 401 signature refusée,
 * 404 paiement inconnu, 503 à relivrer plus tard (agrégateur injoignable, statut pas encore final, paiement désactivé).
 */
export async function handlePaymentWebhook(input: WebhookRequestInput): Promise<WebhookOutcome> {
  const now = input.now ?? new Date();
  const provider = input.provider !== undefined ? input.provider : getPaymentProvider();
  if (!provider) {
    console.error("[paiement] webhook reçu alors que le paiement en ligne n'est pas configuré (PAYMENT_*) : refusé.");
    return reply(503, { error: "payment_disabled" });
  }
  const signature = provider.verifyWebhookSignature({ rawBody: input.rawBody, headers: input.headers, now });
  if (!signature.ok) {
    console.warn(`[paiement] webhook refusé : signature ${signature.reason}`);
    return reply(401, { error: "invalid_signature" });
  }
  const event = provider.parseWebhookEvent(input.rawBody);
  if (!event) return reply(400, { error: "bad_payload" });
  if (!event.isTransactionEvent || event.announcedStatus === "PENDING") return reply(200, { received: true, ignored: true });
  if (!event.transactionId) return reply(400, { error: "missing_transaction" });

  let t: ProviderTransaction;
  try {
    t = await provider.fetchTransaction(event.transactionId);
  } catch (e) {
    console.error("[paiement] relecture de la transaction impossible :", e instanceof Error ? e.message : e);
    return reply(503, { error: "provider_unavailable" });
  }
  if (t.direction && t.direction !== "INBOUND") return reply(200, { received: true, ignored: true });
  if (!isPaymentReference(t.paymentReference)) {
    console.error(`[paiement] transaction ${t.id} sans référence de paiement du site (métadonnées) : non traitée.`);
    return reply(404, { error: "unknown_payment" });
  }
  const payment = await db.payment.findUnique({ where: { reference: t.paymentReference }, select: { id: true, provider: true } });
  if (!payment || payment.provider !== provider.id) {
    console.error(`[paiement] paiement ${t.paymentReference} inconnu pour la transaction ${t.id}.`);
    return reply(404, { error: "unknown_payment" });
  }
  if (t.status === "PENDING" || t.status === "UNKNOWN") {
    // L'événement annonce un résultat que l'agrégateur ne confirme pas encore : à relivrer plus tard.
    return reply(503, { error: "not_final_yet" });
  }

  const eventRecord = {
    receivedAt: now.toISOString(),
    event: event.type,
    raw: input.rawBody.toString("utf8").slice(0, RAW_BODY_MAX_STORED),
    transaction: t.raw,
  };
  try {
    const recorded = await recordOutcome(payment.id, t, event, eventRecord, now);
    const ids = [...recorded.notificationIds];
    // Rejoué à chaque webhook « réussi » : sans effet si déjà appliqué (reprend aussi un traitement interrompu).
    if (recorded.outcome === "SUCCEEDED") ids.push(...(await applySuccess(payment.id, now)));
    if ((recorded.outcome === "FAILED" || recorded.outcome === "CANCELLED") && recorded.changed) ids.push(...(await applyFailure(payment.id)));
    return reply(200, { received: true, outcome: recorded.outcome }, ids);
  } catch (e) {
    console.error("[paiement] traitement du webhook impossible :", e instanceof Error ? e.message : e);
    return reply(500, { error: "processing_failed" });
  }
}

// ─── Lecture pour la page « Payer » (client connecté) ───────────────────────

export type PayableView = {
  kind: "order" | "booking" | "quote";
  reference: string;
  label: string;
  /** Montant lu en base (indicatif : startPayment le recalcule) ; null si inconnu. */
  amount: number | null;
  state: "PAYABLE" | "PAID" | "NOT_PAYABLE";
  /** Explication en français quand state = NOT_PAYABLE. */
  reason?: string;
};

/**
 * Résumé en LECTURE SEULE d'un objet du client connecté, pour la page /paiement. null si l'objet n'existe pas
 * ou appartient à quelqu'un d'autre. Le contrôle qui fait foi reste celui de startPayment (verrous, recalcul).
 */
export async function describePayableForProfile(profileId: string, kind: PayableView["kind"], reference: string, now: Date = new Date()): Promise<PayableView | null> {
  const parsed = payRequestSchema.safeParse({ kind, reference });
  if (!parsed.success) return null;
  const ref = parsed.data.reference;
  if (kind === "order") {
    const o = await db.order.findFirst({
      where: { reference: ref, kind: "SHOP", profileId },
      select: { status: true, totalAmount: true, deliveryFee: true, fulfillmentMode: true, expiresAt: true, priceToConfirm: true },
    });
    if (!o) return null;
    const base = { kind, reference: ref, label: `Commande ${ref}`, amount: o.totalAmount };
    if (o.status === "PAID" || o.status === "FULFILLED") return { ...base, state: "PAID" };
    if (o.status !== "PENDING_PAYMENT" || (o.expiresAt && o.expiresAt <= now)) return { ...base, state: "NOT_PAYABLE", reason: "Cette commande a expiré ou a été annulée." };
    if (o.priceToConfirm) return { ...base, state: "NOT_PAYABLE", reason: "Le prix final doit d'abord être confirmé par notre équipe." };
    if (o.fulfillmentMode === "DELIVERY" && o.deliveryFee === null) {
      return { ...base, state: "NOT_PAYABLE", reason: "Les frais de livraison doivent d'abord être confirmés par notre équipe." };
    }
    return { ...base, state: "PAYABLE" };
  }
  if (kind === "booking") {
    const b = await db.booking.findFirst({
      where: { reference: ref, profileId },
      select: { status: true, sessionId: true, courseType: { select: { name: true, price: true, isGroup: true } } },
    });
    if (!b) return null;
    const base = { kind, reference: ref, label: `Réservation ${ref} — ${b.courseType.name}`, amount: b.courseType.price };
    if (b.status === "CONFIRMED") return { ...base, state: "PAID" };
    if (b.status === "CANCELLED") return { ...base, state: "NOT_PAYABLE", reason: "Cette réservation a été annulée." };
    if (!b.sessionId || !b.courseType.isGroup || !isPayableAmount(b.courseType.price)) {
      return { ...base, state: "NOT_PAYABLE", reason: "Pour cette formule, notre équipe vous contacte pour confirmer la date avant tout paiement." };
    }
    return { ...base, state: "PAYABLE" };
  }
  const q = await db.quote.findFirst({ where: { reference: ref, profileId }, select: { status: true, pricedAmount: true, validUntil: true } });
  if (!q) return null;
  const base = { kind, reference: ref, label: `Devis ${ref}`, amount: q.pricedAmount };
  if (q.status === "PAID") return { ...base, state: "PAID" };
  if (q.status !== "ACCEPTED") return { ...base, state: "NOT_PAYABLE", reason: "Ce devis se paie une fois son prix validé par notre équipe et accepté par vous." };
  if (q.validUntil && q.validUntil <= now) return { ...base, state: "NOT_PAYABLE", reason: "La validité de ce devis est dépassée. Écrivez-nous pour le mettre à jour." };
  return { ...base, state: "PAYABLE" };
}

// ─── Lecture pour la page de retour ─────────────────────────────────────────

export type PaymentReturnView = {
  reference: string;
  status: "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "EXPIRED";
  amount: number;
  objectKind: "PUB" | "SHOP" | "COURSE";
  objectReference: string;
  /** Vrai si le paiement est reçu mais demande une vérification de l'entreprise (stock, place…). */
  needsReview: boolean;
  confirmedAt: string | null;
};

/** État d'un paiement lu en BASE uniquement (jamais auprès de l'agrégateur, jamais depuis l'adresse de retour). */
export async function getPaymentReturnView(reference: unknown, now: Date = new Date()): Promise<PaymentReturnView | null> {
  if (!isPaymentReference(reference)) return null;
  await expireStalePaymentsQuietly(now);
  const p = await db.payment.findUnique({
    where: { reference },
    select: { reference: true, status: true, amount: true, confirmedAt: true, rawWebhook: true, order: { select: { kind: true, reference: true, status: true } } },
  });
  if (!p) return null;
  return {
    reference: p.reference,
    status: p.status,
    amount: p.amount,
    objectKind: p.order.kind,
    objectReference: p.order.reference,
    needsReview: Boolean(readRaw(p.rawWebhook).review),
    confirmedAt: p.confirmedAt?.toISOString() ?? null,
  };
}
