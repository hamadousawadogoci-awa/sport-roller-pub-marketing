// Administration des devis : chiffrer (REQUESTED → PRICED), refuser, note interne. Sans « use server ».
// Règle n° 3 : le prix est fixé ici par l'entreprise, jamais par le navigateur du client.
// Règle n° 4 : un devis ne devient JAMAIS PAID ici (webhook de paiement uniquement : canTransition l'interdit à l'admin).
import { db } from "@/lib/db";
import { entreprise } from "@/content/contact";
import { quotePriceSchema, quoteRejectSchema, quoteNoteSchema } from "@/lib/admin/validation";
import { zodFields } from "@/lib/admin/form";
import { canTransition } from "@/lib/quotes/status";
import { deliverNotifications } from "@/server/notifications";
import { assertAdmin, type AdminActor } from "./guard";
import { done, fail, type AdminResult } from "./result";

/** Données internes d'un devis que la lecture publique n'expose pas (note interne, acompte). */
export async function getQuoteAdminExtras(admin: { role: string }, reference: string) {
  assertAdmin(admin);
  return db.quote.findUnique({
    where: { reference },
    select: { adminNote: true, depositAmount: true, pricedAmount: true, validUntil: true, rejectionReason: true, contactEmail: true },
  });
}

async function notifyClient(quote: { id: string; reference: string; profileId: string | null; contactEmail: string | null }, subject: string, body: string, event: string) {
  if (!quote.contactEmail) return;
  const n = await db.notification.create({
    data: {
      profileId: quote.profileId,
      channel: "EMAIL",
      recipient: quote.contactEmail,
      subject,
      body,
      meta: { type: "quote", id: quote.id, reference: quote.reference, audience: "client", event },
    },
    select: { id: true },
  });
  await deliverNotifications([n.id]);
}

/** Chiffre un devis : prix entier en FCFA, validité, acompte facultatif. REQUESTED → PRICED seulement. */
export async function priceQuote(admin: AdminActor, input: unknown, now: Date = new Date()): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = quotePriceSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const d = parsed.data;
  const validUntil = new Date(`${d.validUntil}T23:59:59.999Z`); // Abidjan = UTC+0
  if (validUntil.getTime() <= now.getTime()) return fail("La date de validité doit être dans le futur.", { validUntil: "Choisissez une date à venir." });

  const quote = await db.quote.findUnique({
    where: { reference: d.reference },
    select: { id: true, reference: true, status: true, profileId: true, contactEmail: true },
  });
  if (!quote) return fail("Devis introuvable.");
  if (!canTransition(quote.status, "PRICED", "admin")) return fail("Ce devis a déjà été traité : il ne peut plus être chiffré.");

  // Le statut est revérifié dans la requête : deux chiffrages simultanés ne passent pas.
  const updated = await db.quote.updateMany({
    where: { id: quote.id, status: "REQUESTED" },
    data: {
      status: "PRICED",
      pricedAmount: d.pricedAmount,
      depositAmount: d.depositAmount ?? null,
      pricedAt: now,
      validUntil,
      adminNote: d.adminNote ?? null,
    },
  });
  if (updated.count !== 1) return fail("Ce devis vient d'être modifié par quelqu'un d'autre. Rechargez la page.");

  await notifyClient(
    quote,
    `Votre devis ${quote.reference} est prêt`,
    `Bonjour,\n\nNous avons étudié votre demande ${quote.reference}. Votre devis est prêt : consultez-le dans votre espace client (rubrique « Mes devis ») ou avec votre lien de suivi, puis acceptez-le pour pouvoir le payer en ligne (ou refusez-le).\n\nPour poser une question, répondez à cet email ou écrivez-nous sur WhatsApp.\n\n${entreprise.nom}`,
    "priced",
  );
  return done("Devis chiffré. Le client a été prévenu.");
}

/** Refus d'un devis (REQUESTED ou PRICED) avec un motif. */
export async function rejectQuote(admin: AdminActor, input: unknown, now: Date = new Date()): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = quoteRejectSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const { reference, reason } = parsed.data;
  const quote = await db.quote.findUnique({
    where: { reference },
    select: { id: true, reference: true, status: true, profileId: true, contactEmail: true },
  });
  if (!quote) return fail("Devis introuvable.");
  if (!canTransition(quote.status, "REJECTED", "admin")) return fail("Ce devis ne peut plus être refusé.");
  const updated = await db.quote.updateMany({
    where: { id: quote.id, status: quote.status },
    data: { status: "REJECTED", rejectedAt: now, rejectionReason: reason },
  });
  if (updated.count !== 1) return fail("Ce devis vient d'être modifié par quelqu'un d'autre. Rechargez la page.");
  await notifyClient(
    quote,
    `Votre demande ${quote.reference}`,
    `Bonjour,\n\nNous ne pouvons pas donner suite à votre demande ${quote.reference}.\nMotif : ${reason}\n\nN'hésitez pas à nous contacter pour en discuter.\n\n${entreprise.nom}`,
    "rejected",
  );
  return done("Devis refusé. Le client a été prévenu.");
}

export async function setQuoteNote(admin: AdminActor, input: unknown): Promise<AdminResult> {
  assertAdmin(admin);
  const parsed = quoteNoteSchema.safeParse(input);
  if (!parsed.success) return fail("Corrigez les champs en rouge.", zodFields(parsed.error));
  const updated = await db.quote.updateMany({ where: { reference: parsed.data.reference }, data: { adminNote: parsed.data.adminNote ?? null } });
  return updated.count === 1 ? done("Note enregistrée.") : fail("Devis introuvable.");
}
