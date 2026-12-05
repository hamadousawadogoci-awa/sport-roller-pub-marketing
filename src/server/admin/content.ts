// Administration : actualités, demandes de contact, clients, paiements (lecture seule) et tableau de bord. Sans « use server ».
// Paiements : jamais de rawWebhook ni d'identifiant fournisseur ; aucune écriture.
import { db } from "@/lib/db";
import { zodFields } from "@/lib/admin/form";
import { articleSchema, contactHandleSchema, idSchema, slugify } from "@/lib/admin/validation";
import { assertAdmin, type AdminActor } from "./guard";
import { done, fail, isUniqueViolation, type AdminResult } from "./result";
import type { Prisma } from "@/generated/prisma/client";

const PAGE = 20;
function pager(total: number, requested: number) {
  const pageCount = Math.max(1, Math.ceil(total / PAGE));
  const page = Math.min(Math.max(1, requested), pageCount);
  return { page, pageCount, skip: (page - 1) * PAGE, take: PAGE };
}

// ─── Actualités ──────────────────────────────────────────────────────────────

export async function listArticlesAdmin(admin: { role: string }) {
  assertAdmin(admin);
  return db.article.findMany({ orderBy: { updatedAt: "desc" }, select: { id: true, title: true, slug: true, status: true, publishedAt: true, updatedAt: true } });
}

export async function getArticleAdmin(admin: { role: string }, id: string) {
  assertAdmin(admin);
  if (!idSchema.safeParse(id).success) return null;
  return db.article.findUnique({ where: { id } });
}

export async function saveArticle(admin: AdminActor, input: unknown, now: Date = new Date()): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = articleSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const { id, title, excerpt, coverImage, status, content } = parsed.data;
  const slug = parsed.data.slug ?? slugify(title);
  if (slug.length < 2) return fail("Adresse (slug) impossible à créer à partir du titre.", { slug: "Indiquez une adresse (slug)." });
  const base = { title, slug, content, excerpt: excerpt ?? null, coverImage: coverImage ?? null, status };
  try {
    if (id) {
      const current = await db.article.findUnique({ where: { id }, select: { publishedAt: true } });
      if (!current) return fail("Article introuvable.");
      // La date de publication est fixée à la première publication, jamais modifiée ensuite.
      const publishedAt = status === "PUBLISHED" ? (current.publishedAt ?? now) : current.publishedAt;
      await db.article.update({ where: { id }, data: { ...base, publishedAt } });
      return done(status === "PUBLISHED" ? "Article enregistré et publié." : "Brouillon enregistré.");
    }
    const created = await db.article.create({
      data: { ...base, publishedAt: status === "PUBLISHED" ? now : null, authorId: admin.id },
      select: { id: true },
    });
    return done(status === "PUBLISHED" ? "Article publié." : "Brouillon créé.", `/admin/actualites/${created.id}`);
  } catch (e) {
    if (isUniqueViolation(e)) return fail("Cette adresse (slug) est déjà utilisée.", { slug: "Adresse déjà utilisée par un autre article." });
    throw e;
  }
}

export async function deleteArticle(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const id = idSchema.safeParse(input);
  if (!id.success) return fail("Identifiant invalide.");
  const res = await db.article.deleteMany({ where: { id: id.data } });
  return res.count === 1 ? done("Article supprimé.", "/admin/actualites") : fail("Article introuvable.");
}

// ─── Demandes de contact ─────────────────────────────────────────────────────

export async function listContactRequests(admin: { role: string }) {
  assertAdmin(admin);
  return db.contactRequest.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 100 });
}

export async function markContactHandled(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = contactHandleSchema.safeParse(input);
  if (!parsed.success) return fail("Identifiant invalide.");
  const res = await db.contactRequest.updateMany({ where: { id: parsed.data.id }, data: { status: "HANDLED" } });
  return res.count === 1 ? done("Demande marquée comme traitée.") : fail("Demande introuvable.");
}

// ─── Clients (lecture seule) ─────────────────────────────────────────────────

export async function listClientsAdmin(admin: { role: string }, opts: { q: string; page: number }) {
  assertAdmin(admin);
  const q = opts.q.trim().slice(0, 60);
  const where: Prisma.ProfileWhereInput = q
    ? { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\s/g, "") } }] }
    : {};
  const total = await db.profile.count({ where });
  const p = pager(total, opts.page);
  const items = await db.profile.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: p.skip,
    take: p.take,
    select: {
      id: true, fullName: true, email: true, phone: true, role: true, createdAt: true,
      _count: { select: { orders: true, bookings: true, quotes: true } },
    },
  });
  return { items, total, page: p.page, pageCount: p.pageCount };
}

// ─── Paiements (LECTURE SEULE) ───────────────────────────────────────────────

const PAYMENT_STATUSES = ["PENDING", "SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"] as const;
export type PaymentStatusFilter = (typeof PAYMENT_STATUSES)[number];
export function parsePaymentStatus(v: unknown): PaymentStatusFilter | null {
  return typeof v === "string" && (PAYMENT_STATUSES as readonly string[]).includes(v) ? (v as PaymentStatusFilter) : null;
}

export async function listPaymentsAdmin(admin: { role: string }, opts: { status: PaymentStatusFilter | null; page: number }) {
  assertAdmin(admin);
  const where: Prisma.PaymentWhereInput = opts.status ? { status: opts.status } : {};
  const total = await db.payment.count({ where });
  const p = pager(total, opts.page);
  const items = await db.payment.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: p.skip,
    take: p.take,
    // rawWebhook, providerTransactionId : jamais sélectionnés.
    select: {
      reference: true, provider: true, method: true, amount: true, currency: true, status: true, confirmedAt: true, createdAt: true,
      order: { select: { reference: true, kind: true, contactName: true } },
    },
  });
  return { items, total, page: p.page, pageCount: p.pageCount };
}

// ─── Tableau de bord ─────────────────────────────────────────────────────────

export async function getDashboardCounts(admin: { role: string }) {
  assertAdmin(admin);
  const now = new Date();
  const [quotesToPrice, ordersToHandle, paymentsPending, contactsNew, upcomingSessions, bookingsPending, lowStock, clients] = await Promise.all([
    db.quote.count({ where: { status: "REQUESTED" } }),
    db.order.count({ where: { status: "PAID" } }),
    db.payment.count({ where: { status: "PENDING" } }),
    db.contactRequest.count({ where: { status: "NEW" } }),
    db.courseSession.count({ where: { status: "SCHEDULED", startsAt: { gte: now } } }),
    db.booking.count({ where: { status: "PENDING_PAYMENT" } }),
    db.productVariant.count({ where: { isActive: true, stock: { lte: 3 }, product: { isActive: true, unlimitedStock: false } } }),
    db.profile.count(),
  ]);
  return { quotesToPrice, ordersToHandle, paymentsPending, contactsNew, upcomingSessions, bookingsPending, lowStock, clients };
}
