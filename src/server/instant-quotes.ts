// Devis instantané (/pub/devis) : enregistrement de la demande. Côté serveur uniquement, SANS "use server"
// (point d'entrée public : l'action createInstantQuote de src/server/quotes.ts).
//
// Règles (CLAUDE.md §7) :
// - le prix est RECALCULÉ ici à partir des seules quantités (règle 2) ; aucun montant n'est lu du navigateur ;
// - flyers et hôtesses : tarif fixe → demande créée ACCEPTED avec prix et acompte (30 %), payable tout de suite ;
//   la réservation passe CONFIRMED uniquement par le webhook signé du paiement de l'acompte (règle 4) ;
// - caravane : prix « à partir de » → demande REQUESTED, sans paiement, chiffrée par l'entreprise (règle 3).
import { db } from "@/lib/db";
import { abidjanYear, isoDayToDate } from "@/lib/dates";
import { isEmailConfigured } from "@/lib/email";
import { generateGuestToken, guestTrackingPath, hashGuestToken } from "@/lib/quotes/guest-token";
import { computeInstantDetails, parseInstantDetails, type InstantDetails } from "@/lib/quotes/instant-details";
import { isPaymentReference } from "@/lib/payment/reference";
import { clientInstantRequestEmail, companyInstantRequestEmail, type InstantEmailInfo } from "@/lib/quotes/instant-emails";
import { INSTANT_QUOTE_SOURCE, instantQuoteSchema, instantServiceSlugs } from "@/lib/quotes/instant-schema";
import { isIpSaltMissingInProduction } from "@/lib/quotes/request-guards";
import { getCommune } from "@/content/communes";
import { companyNotificationEmail } from "./notifications";
import { enforceQuoteLimitsTx, hashIp, MESSAGES, MIN_FILL_MS, nextQuoteReferenceTx, RateLimitError, type QuoteRequestContext } from "./quote-requests";

export type InstantQuoteResult =
  | {
      ok: true;
      reference: string;
      /** Détail recalculé par le serveur (fait foi pour l'affichage). */
      details: InstantDetails;
      /** Vrai si l'acompte peut être payé en ligne tout de suite (flyers, hôtesses). */
      payable: boolean;
      /** Visiteur sans compte : jeton secret (paiement + suivi). Donné une seule fois, jamais stocké en clair. */
      token?: string;
      trackingPath?: string;
    }
  | { ok: false; errors?: Record<string, string>; message?: string };

type Internal = InstantQuoteResult & { notificationIds?: string[]; emailOverrides?: Record<string, string> };

function fieldErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) out[issue.path.map(String).join(".") || "form"] ??= issue.message;
  return out;
}

/** Enregistre la demande. Ne lève jamais d'exception. Notifications créées PENDING (envoi après la réponse). */
export async function submitInstantQuote(input: unknown, ctx: QuoteRequestContext): Promise<Internal> {
  const now = ctx.now ?? new Date();
  if (isIpSaltMissingInProduction(process.env)) {
    console.error("[devis] QUOTE_IP_SALT absent en production : demandes refusées. Définir cette variable chez l'hébergeur.");
    return { ok: false, message: MESSAGES.technical };
  }
  const parsed = instantQuoteSchema.safeParse(input);
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: false, message: MESSAGES.spam };
    return { ok: false, errors: fieldErrors(parsed.error.issues) };
  }
  const data = parsed.data;
  const elapsed = now.getTime() - data.startedAt;
  if (elapsed < MIN_FILL_MS || elapsed > 7 * 24 * 60 * 60 * 1000) return { ok: false, message: MESSAGES.spam };

  const details = computeInstantDetails(data);
  if (!details) return { ok: false, errors: { form: "Choix incomplet : vérifiez la quantité et la formule." } };
  const payable = !details.priceIsIndicative && details.deposit > 0;
  const ipHash = hashIp(ctx.ip);

  try {
    const [service, zones] = await Promise.all([
      db.service.findFirst({ where: { slug: instantServiceSlugs[data.prestation], isActive: true }, select: { id: true } }),
      data.zones.length
        ? db.zone.findMany({ where: { slug: { in: data.zones.map((z) => z.commune) } }, select: { id: true, slug: true } })
        : Promise.resolve([]),
    ]);
    const zoneIdBySlug = new Map(zones.map((z) => [z.slug, z.id]));
    const quoteZones = data.zones.map((z) => ({ zoneId: zoneIdBySlug.get(z.commune), quartiers: z.quartiers }));
    if (quoteZones.some((z) => !z.zoneId)) {
      console.error("[devis] commune absente de la base (lancer npm run db:seed)");
      return { ok: false, message: MESSAGES.technical };
    }
    const guestToken = ctx.profileId ? null : generateGuestToken();
    const desired = isoDayToDate(data.desiredDate);

    const created = await db.$transaction(
      async (tx) => {
        await enforceQuoteLimitsTx(tx, { ipHash, phone: data.phone, email: data.email, now });
        const reference = await nextQuoteReferenceTx(tx, abidjanYear(now));
        const quote = await tx.quote.create({
          data: {
            reference,
            profileId: ctx.profileId,
            contactName: data.name,
            contactPhone: data.phone,
            contactEmail: data.email,
            serviceId: service?.id ?? null,
            zoneId: quoteZones[0]?.zoneId ?? null,
            message: data.message,
            options: details,
            quantity: details.flyers,
            quantityUnit: details.flyers !== null ? "flyers" : null,
            durationValue: details.days ?? (details.formula ? 1 : null),
            durationUnit: details.days !== null || details.formula ? "DAY" : null,
            agentsCount: details.agents ?? details.hostesses ?? null,
            desiredDate: desired,
            otherLocation: data.otherLocation ?? null,
            source: INSTANT_QUOTE_SOURCE,
            ipHash,
            // La réservation en ligne vaut accord pour être recontacté au sujet de cette demande.
            consentContact: true,
            guestTokenHash: guestToken ? hashGuestToken(guestToken) : null,
            ...(payable
              ? {
                  status: "ACCEPTED" as const,
                  pricedAmount: details.total,
                  depositAmount: details.deposit,
                  pricedAt: now,
                  acceptedAt: now,
                  // L'acompte peut être payé jusqu'à la veille de la date souhaitée (minuit, heure d'Abidjan).
                  validUntil: desired,
                }
              : { status: "REQUESTED" as const }),
            zones: { create: quoteZones.map((z) => ({ zoneId: z.zoneId as string, quartiers: z.quartiers })) },
          },
          select: { id: true },
        });

        const info: InstantEmailInfo = {
          reference,
          details,
          zones: data.zones.map((z) => {
            const name = getCommune(z.commune)?.name ?? z.commune;
            return z.quartiers.length ? `${name} (${z.quartiers.join(", ")})` : name;
          }),
          otherLocation: data.otherLocation ?? null,
          desiredDate: data.desiredDate,
          message: data.message || null,
          contactName: data.name,
          contactPhone: data.phone,
          contactEmail: data.email,
        };
        const meta = { type: "quote", id: quote.id, reference, event: "instant-request" };
        const company = companyInstantRequestEmail(info, ctx.siteUrl);
        // Texte enregistré SANS le lien secret (le jeton n'est jamais stocké).
        const client = clientInstantRequestEmail(info);
        const c = await tx.notification.create({
          data: { profileId: null, channel: "EMAIL", recipient: companyNotificationEmail(), subject: company.subject, body: company.body, meta: { ...meta, audience: "company" } },
          select: { id: true },
        });
        const n = await tx.notification.create({
          data: { profileId: ctx.profileId, channel: "EMAIL", recipient: data.email, subject: client.subject, body: client.body, meta: { ...meta, audience: "client" } },
          select: { id: true },
        });
        return { reference, info, companyId: c.id, clientId: n.id };
      },
      { timeout: 15_000, maxWait: 10_000 },
    );

    const trackingPath = guestToken ? guestTrackingPath(guestToken) : undefined;
    const emailOverrides =
      trackingPath && ctx.siteUrl && isEmailConfigured()
        ? { [created.clientId]: clientInstantRequestEmail(created.info, { trackingUrl: `${ctx.siteUrl.replace(/\/+$/, "")}${trackingPath}` }).body }
        : undefined;

    return {
      ok: true,
      reference: created.reference,
      details,
      payable,
      ...(guestToken ? { token: guestToken, trackingPath } : {}),
      notificationIds: [created.companyId, created.clientId],
      emailOverrides,
    };
  } catch (e) {
    if (e instanceof RateLimitError) return { ok: false, message: MESSAGES[e.kind] };
    console.error("[devis] enregistrement impossible :", e instanceof Error ? e.message : e);
    return { ok: false, message: MESSAGES.technical };
  }
}

// ─── Page de confirmation (/pub/devis/confirmation?ref=PAY-…) ───────────────

export type InstantConfirmationView = {
  paymentStatus: "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "EXPIRED";
  paymentReference: string;
  amount: number;
  reference: string;
  quoteStatus: string;
  confirmed: boolean;
  details: InstantDetails;
  zones: string[];
  otherLocation: string | null;
  desiredDate: Date | null;
};

/**
 * Lu en BASE uniquement (le webhook signé est seul à confirmer). La référence PAY-… est aléatoire (80 bits) ;
 * la page n'affiche ni nom, ni téléphone, ni email, ni description libre.
 */
export async function getInstantConfirmationView(paymentReference: unknown): Promise<InstantConfirmationView | null> {
  if (!isPaymentReference(paymentReference)) return null;
  const p = await db.payment.findUnique({
    where: { reference: paymentReference },
    select: {
      reference: true,
      status: true,
      amount: true,
      order: {
        select: {
          quote: {
            select: {
              reference: true, status: true, source: true, options: true, otherLocation: true, desiredDate: true,
              zones: { orderBy: { zone: { sortOrder: "asc" } }, select: { quartiers: true, zone: { select: { name: true } } } },
            },
          },
        },
      },
    },
  });
  const q = p?.order.quote;
  const details = q && q.source === INSTANT_QUOTE_SOURCE ? parseInstantDetails(q.options) : null;
  if (!p || !q || !details) return null;
  return {
    paymentStatus: p.status,
    paymentReference: p.reference,
    amount: p.amount,
    reference: q.reference,
    quoteStatus: q.status,
    confirmed: q.status === "CONFIRMED",
    details,
    zones: q.zones.map((z) => (z.quartiers.length ? `${z.zone.name} (${z.quartiers.join(", ")})` : z.zone.name)),
    otherLocation: q.otherLocation,
    desiredDate: q.desiredDate,
  };
}
