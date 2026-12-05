// Administration des commandes : liste, détail, statuts (terminée / annulée). Sans « use server ».
// Le paiement n'est jamais confirmé ici (règle n° 4). Le stock est géré par les fonctions existantes de src/server/orders.ts
// (cancelOrder pour une commande non payée, restockOrder pour une commande payée : stock remis une seule fois).
import { db } from "@/lib/db";
import { zodFields } from "@/lib/admin/form";
import { orderActionSchema } from "@/lib/admin/validation";
import { isOrderStatus, type OrderStatusValue } from "@/lib/shop/status";
import { cancelBooking } from "@/server/bookings";
import { cancelOrder, restockOrder } from "@/server/orders";
import { assertAdmin, type AdminActor } from "./guard";
import { done, fail, type AdminResult } from "./result";
import type { Prisma } from "@/generated/prisma/client";

export const ADMIN_PAGE_SIZE = 20;
const KINDS = ["PUB", "SHOP", "COURSE"] as const;
export type OrderKindValue = (typeof KINDS)[number];

export function parseKindFilter(v: unknown): OrderKindValue | null {
  return typeof v === "string" && (KINDS as readonly string[]).includes(v) ? (v as OrderKindValue) : null;
}
export function parseOrderStatusFilter(v: unknown): OrderStatusValue | null {
  return isOrderStatus(v) ? v : null;
}
export function parsePageParam(v: unknown): number {
  const n = typeof v === "string" && /^\d{1,6}$/.test(v) ? Number(v) : 1;
  return n >= 1 ? n : 1;
}

export async function listOrdersAdmin(admin: { role: string }, opts: { status: OrderStatusValue | null; kind: OrderKindValue | null; page: number }) {
  assertAdmin(admin);
  const where: Prisma.OrderWhereInput = { ...(opts.status ? { status: opts.status } : {}), ...(opts.kind ? { kind: opts.kind } : {}) };
  const total = await db.order.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const page = Math.min(opts.page, pageCount);
  const items = await db.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
    select: { reference: true, kind: true, status: true, contactName: true, totalAmount: true, fulfillmentMode: true, createdAt: true },
  });
  return { items, total, page, pageCount };
}

/** Détail : jamais de rawWebhook ni d'empreinte d'IP. */
export async function getOrderAdmin(admin: { role: string }, reference: string) {
  assertAdmin(admin);
  if (!/^[A-Z]{2,4}-\d{4}-\d{4,}$/.test(reference)) return null;
  return db.order.findUnique({
    where: { reference },
    select: {
      reference: true, kind: true, status: true, contactName: true, contactPhone: true, contactEmail: true,
      subtotalAmount: true, deliveryFee: true, totalAmount: true, priceToConfirm: true, fulfillmentMode: true, deliveryAddress: true,
      paidAt: true, cancelledAt: true, stockCommittedAt: true, stockRestoredAt: true, createdAt: true,
      zone: { select: { name: true } },
      items: { select: { id: true, label: true, quantity: true, unitPrice: true, lineTotal: true } },
      payments: { orderBy: { createdAt: "desc" }, select: { reference: true, provider: true, method: true, amount: true, status: true, confirmedAt: true, createdAt: true } },
    },
  });
}

/** FULFILL : commande payée → terminée (livrée / retirée). CANCEL : non payée → annulée ; payée → annulée + stock remis. */
export async function updateOrderStatus(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = orderActionSchema.safeParse(input);
  if (!parsed.success) return fail("Action invalide.", zodFields(parsed.error));
  const { reference, action } = parsed.data;
  const order = await db.order.findUnique({ where: { reference }, select: { id: true, status: true, kind: true } });
  if (!order) return fail("Commande introuvable.");

  if (action === "FULFILL") {
    const res = await db.order.updateMany({ where: { id: order.id, status: "PAID" }, data: { status: "FULFILLED" } });
    return res.count === 1 ? done("Commande marquée comme terminée.") : fail("Seule une commande payée peut être marquée comme terminée.");
  }
  if (order.status === "FULFILLED") return fail("Une commande terminée ne peut plus être annulée.");
  if (order.status === "CANCELLED") return done("Cette commande est déjà annulée.");
  const r = order.status === "PAID" ? await restockOrder(order.id) : await cancelOrder(order.id);
  if (!r.ok) return fail("L'annulation n'a pas pu être faite (état de la commande modifié). Rechargez la page.");
  // Commande de cours : la réservation liée est annulée aussi, pour rendre la place (une seule fois).
  if (order.kind === "COURSE") {
    const bookings = await db.booking.findMany({ where: { orderId: order.id }, select: { id: true } });
    for (const b of bookings) await cancelBooking(b.id);
  }
  return done(order.status === "PAID" ? "Commande annulée et stock remis. Pensez à rembourser le client." : "Commande annulée.");
}
