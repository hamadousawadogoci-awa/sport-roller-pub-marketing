// « Activité récente » du client : commandes, devis, réservations et paiements réunis par date (sans « use server »).
import { formatFCFA } from "@/lib/format";
import { quoteStatusLabels } from "@/lib/quotes/status";
import { listProfileBookings } from "./bookings-read";
import { listProfileOrders } from "./orders-read";
import { listProfilePayments } from "./payments-read";
import { listProfileQuotes } from "./quotes-read";

export type ActivityItem = {
  key: string;
  date: string;
  kind: "Commande" | "Devis" | "Réservation" | "Paiement";
  title: string;
  detail: string;
  href: string;
};

export async function listRecentActivity(profile: { id: string }, limit = 8): Promise<ActivityItem[]> {
  const [orders, quotes, bookings, payments] = await Promise.all([
    listProfileOrders(profile),
    listProfileQuotes(profile),
    listProfileBookings(profile),
    listProfilePayments(profile, 20),
  ]);
  const items: ActivityItem[] = [
    ...orders.map((o) => ({
      key: `order-${o.reference}`, date: o.createdAt, kind: "Commande" as const, title: o.reference,
      detail: `${o.statusLabel} · ${formatFCFA(o.totalAmount)}`, href: "/compte/commandes",
    })),
    ...quotes.map((q) => ({
      key: `quote-${q.reference}`, date: q.createdAt.toISOString(), kind: "Devis" as const, title: q.reference,
      detail: quoteStatusLabels[q.status], href: "/compte/devis",
    })),
    ...bookings.map((b) => ({
      key: `booking-${b.reference}`, date: b.createdAt, kind: "Réservation" as const, title: b.reference,
      detail: `${b.courseName} · ${b.statusLabel}`, href: "/compte/reservations",
    })),
    ...payments.map((p) => ({
      key: `payment-${p.reference}`, date: p.date, kind: "Paiement" as const, title: formatFCFA(p.amount),
      detail: `${p.statusLabel} · ${p.methodLabel}`, href: "/compte/paiements",
    })),
  ];
  return items.sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, limit);
}
