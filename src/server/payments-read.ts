// Lecture des paiements du client connecté (sans « use server »). Côté serveur uniquement.
// L'identifiant du client est passé par l'appelant (session serveur), jamais lu dans l'URL.
// Jamais sélectionnés : rawWebhook, id, providerTransactionId, orderId, ipHash.
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

export type PaymentStatusValue = "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "EXPIRED";

export const paymentStatusLabels: Record<PaymentStatusValue, string> = {
  PENDING: "En attente",
  SUCCEEDED: "Payé",
  FAILED: "Échoué",
  CANCELLED: "Annulé",
  EXPIRED: "Expiré",
};

export const paymentMethodLabels: Record<string, string> = {
  orange_money: "Orange Money",
  mtn_momo: "MTN MoMo",
  moov_money: "Moov Money",
  wave: "Wave",
  card: "Carte bancaire",
};

const select = {
  reference: true,
  method: true,
  amount: true,
  status: true,
  confirmedAt: true,
  createdAt: true,
  order: { select: { reference: true, kind: true } },
} satisfies Prisma.PaymentSelect;

export type ClientPayment = {
  reference: string;
  methodLabel: string;
  amount: number;
  status: PaymentStatusValue;
  statusLabel: string;
  /** Date de confirmation si payé, sinon date de la tentative (ISO 8601). */
  date: string;
  orderReference: string;
  /** Page de l'espace client où retrouver l'objet payé. */
  orderHref: string;
};

const kindHref = { SHOP: "/compte/commandes", COURSE: "/compte/reservations", PUB: "/compte/devis" } as const;

/** Paiements rattachés au client par sa commande, son devis ou sa réservation. Plus récents d'abord. */
export async function listProfilePayments(profile: { id: string }, limit = 100): Promise<ClientPayment[]> {
  const rows = await db.payment.findMany({
    where: {
      order: {
        OR: [
          { profileId: profile.id },
          { quote: { is: { profileId: profile.id } } },
          { bookings: { some: { profileId: profile.id } } },
        ],
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select,
  });
  return rows.map((r) => ({
    reference: r.reference,
    methodLabel: (r.method && paymentMethodLabels[r.method]) || "Non précisé",
    amount: r.amount,
    status: r.status,
    statusLabel: paymentStatusLabels[r.status],
    date: (r.confirmedAt ?? r.createdAt).toISOString(),
    orderReference: r.order.reference,
    orderHref: kindHref[r.order.kind],
  }));
}
