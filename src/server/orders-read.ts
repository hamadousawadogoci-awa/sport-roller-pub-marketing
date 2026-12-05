// Lecture des commandes de la boutique par leur propriétaire (sans « use server »). Côté serveur uniquement.
// Chaque lecture reçoit le profil connecté en paramètre ; l'identifiant du client ne vient jamais de l'URL.
// Champs internes jamais sélectionnés : ipHash, profileId, identifiants, consentement, stock, horodatages de stock.
import { db } from "@/lib/db";
import { isOrderReference } from "@/lib/shop/reference";
import { fulfillmentLabels, orderStatusLabel } from "@/lib/shop/status";
import type { ClientOrder } from "@/lib/shop/types";
import type { Prisma } from "@/generated/prisma/client";
import { releaseExpiredOrdersQuietly } from "./orders";

export { attachGuestOrdersToProfile } from "./orders";

const clientSelect = {
  reference: true,
  status: true,
  createdAt: true,
  paidAt: true,
  expiresAt: true,
  fulfillmentMode: true,
  deliveryAddress: true,
  subtotalAmount: true,
  deliveryFee: true,
  totalAmount: true,
  priceToConfirm: true,
  zone: { select: { name: true } },
  items: {
    orderBy: { id: "asc" },
    select: { label: true, quantity: true, unitPrice: true, lineTotal: true, variant: { select: { product: { select: { slug: true, isActive: true } } } } },
  },
} satisfies Prisma.OrderSelect;

type ClientRow = Prisma.OrderGetPayload<{ select: typeof clientSelect }>;

function toClientOrder(row: ClientRow): ClientOrder {
  const mode = row.fulfillmentMode ?? "PICKUP";
  return {
    reference: row.reference,
    status: row.status,
    statusLabel: orderStatusLabel(row.status, mode),
    createdAt: row.createdAt.toISOString(),
    paidAt: row.paidAt?.toISOString() ?? null,
    expiresAt: row.status === "PENDING_PAYMENT" && row.expiresAt ? row.expiresAt.toISOString() : null,
    fulfillmentMode: mode,
    fulfillmentLabel: fulfillmentLabels[mode],
    deliveryAddress: mode === "DELIVERY" ? row.deliveryAddress : null,
    zoneName: mode === "DELIVERY" ? (row.zone?.name ?? null) : null,
    subtotal: row.subtotalAmount ?? row.totalAmount,
    deliveryFee: row.deliveryFee,
    deliveryFeePending: mode === "DELIVERY" && row.deliveryFee === null,
    priceToConfirm: row.priceToConfirm,
    totalAmount: row.totalAmount,
    currency: "XOF",
    items: row.items.map((i) => ({
      label: i.label,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
      productSlug: i.variant?.product.isActive ? i.variant.product.slug : null,
    })),
  };
}

/** Commandes boutique du client connecté, de la plus récente à la plus ancienne. */
export async function listProfileOrders(profile: { id: string }): Promise<ClientOrder[]> {
  await releaseExpiredOrdersQuietly(new Date());
  const rows = await db.order.findMany({
    where: { profileId: profile.id, kind: "SHOP" },
    orderBy: { createdAt: "desc" },
    select: clientSelect,
  });
  return rows.map(toClientOrder);
}

/** Une commande du client connecté ; null si la référence n'existe pas OU appartient à quelqu'un d'autre (→ 404). */
export async function getProfileOrder(profile: { id: string }, reference: string): Promise<ClientOrder | null> {
  if (!isOrderReference(reference)) return null;
  await releaseExpiredOrdersQuietly(new Date());
  const row = await db.order.findFirst({ where: { reference, profileId: profile.id, kind: "SHOP" }, select: clientSelect });
  return row ? toClientOrder(row) : null;
}
