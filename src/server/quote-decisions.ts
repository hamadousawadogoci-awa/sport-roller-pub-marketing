// Réponse du client à un devis chiffré (accepter / refuser). Côté serveur uniquement, SANS « use server ».
// - Entrée validée par Zod (quoteDecisionSchema, strict : aucun montant ni statut accepté du navigateur).
// - Propriété vérifiée côté serveur : compte en session (profileId) OU lien secret de suivi (empreinte SHA-256).
// - Transition atomique : ligne verrouillée (FOR UPDATE), règles de status.ts (acteur « client »),
//   puis mise à jour conditionnée au statut PRICED. Deux clics simultanés : un seul passe.
// - Notifications (entreprise + client) créées dans la même transaction, envoyées après la réponse.
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import {
  checkClientDecision,
  clientQuoteDecisionEmail,
  clientRejectionReason,
  companyQuoteDecisionEmail,
  decisionTarget,
  quoteDecisionSchema,
  type QuoteDecision,
} from "@/lib/quotes/decision";
import { hashGuestToken } from "@/lib/quotes/guest-token";
import { isQuoteStatus } from "@/lib/quotes/status";
import { companyNotificationEmail } from "./notifications";

export type QuoteDecisionContext = {
  /** Profil en session (lu côté serveur), jamais une valeur envoyée par le navigateur. */
  profileId: string | null;
  siteUrl?: string;
};

export type QuoteDecisionResult =
  | { ok: true; status: "ACCEPTED" | "REJECTED"; message: string; notificationIds: string[] }
  | {
      ok: false;
      code: "INVALID" | "NOT_FOUND" | "NOT_PENDING" | "EXPIRED" | "NO_PRICE" | "CONFLICT" | "ERROR";
      message: string;
      errors?: Record<string, string>;
    };

type LockedQuote = {
  id: string;
  reference: string;
  status: string;
  profileId: string | null;
  guestTokenHash: string | null;
  pricedAmount: number | null;
  validUntil: Date | null;
  contactName: string;
  contactEmail: string | null;
  serviceName: string | null;
};

class DecisionError extends Error {
  constructor(readonly result: Extract<QuoteDecisionResult, { ok: false }>) {
    super(result.code);
  }
}

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

const NOT_FOUND = { ok: false, code: "NOT_FOUND", message: "Devis introuvable." } as const;

/** Accepte (PRICED → ACCEPTED) ou refuse (PRICED → REJECTED) un devis, pour son propriétaire seulement. */
export async function decideQuote(input: unknown, ctx: QuoteDecisionContext, now: Date = new Date()): Promise<QuoteDecisionResult> {
  const parsed = quoteDecisionSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      errors[key] ??= issue.message;
    }
    return { ok: false, code: "INVALID", message: "Demande invalide. Rechargez la page.", errors };
  }
  const { reference, decision, token, reason } = parsed.data;
  // Ni compte ni lien : rien à vérifier, même réponse qu'un devis inconnu.
  if (!ctx.profileId && !token) return NOT_FOUND;

  try {
    const done = await db.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<LockedQuote[]>`
          SELECT q."id", q."reference", q."status"::text AS "status", q."profileId"::text AS "profileId", q."guestTokenHash",
                 q."pricedAmount", q."validUntil", q."contactName", q."contactEmail", s."name" AS "serviceName"
          FROM "quotes" q LEFT JOIN "services" s ON s."id" = q."serviceId"
          WHERE q."reference" = ${reference}
          FOR UPDATE OF q`;
        const q = rows[0];
        if (!q || !isQuoteStatus(q.status)) throw new DecisionError(NOT_FOUND);
        const byAccount = Boolean(ctx.profileId && q.profileId === ctx.profileId);
        const byToken = Boolean(token && q.guestTokenHash && sameHash(hashGuestToken(token), q.guestTokenHash));
        // Devis d'un autre client : même réponse qu'un devis inexistant (on ne confirme pas son existence).
        if (!byAccount && !byToken) throw new DecisionError(NOT_FOUND);

        const check = checkClientDecision({ status: q.status, pricedAmount: q.pricedAmount, validUntil: q.validUntil }, decision, now);
        if (!check.ok) throw new DecisionError({ ok: false, code: check.code, message: check.message });

        const target = decisionTarget(decision);
        // Conditionné au statut PRICED (et à la validité pour une acceptation) : rien ne passe si le devis a bougé.
        const updated = await tx.quote.updateMany({
          where:
            decision === "accept"
              ? { id: q.id, status: "PRICED", OR: [{ validUntil: null }, { validUntil: { gt: now } }] }
              : { id: q.id, status: "PRICED" },
          data:
            decision === "accept"
              ? { status: "ACCEPTED", acceptedAt: now }
              : { status: "REJECTED", rejectedAt: now, rejectionReason: clientRejectionReason(reason) },
        });
        if (updated.count !== 1) {
          throw new DecisionError({ ok: false, code: "CONFLICT", message: "Ce devis vient d'être modifié. Rechargez la page." });
        }

        const info = { reference: q.reference, contactName: q.contactName, serviceName: q.serviceName, amount: q.pricedAmount, reason };
        const meta = { type: "quote", id: q.id, reference: q.reference, event: decision === "accept" ? "accepted" : "rejected_by_client" };
        const ids: string[] = [];
        const company = companyQuoteDecisionEmail(decision, info, ctx.siteUrl);
        const c = await tx.notification.create({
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
        ids.push(c.id);
        if (q.contactEmail) {
          const client = clientQuoteDecisionEmail(decision, info);
          const n = await tx.notification.create({
            data: {
              profileId: q.profileId,
              channel: "EMAIL",
              recipient: q.contactEmail,
              subject: client.subject,
              body: client.body,
              meta: { ...meta, audience: "client" },
            },
            select: { id: true },
          });
          ids.push(n.id);
        }
        return { target, ids };
      },
      { timeout: 15_000, maxWait: 10_000 },
    );

    return {
      ok: true,
      status: done.target === "ACCEPTED" ? "ACCEPTED" : "REJECTED",
      message: successMessage(decision),
      notificationIds: done.ids,
    };
  } catch (e) {
    if (e instanceof DecisionError) return e.result;
    console.error("[devis] réponse du client impossible :", e instanceof Error ? e.message : e);
    return { ok: false, code: "ERROR", message: "Une erreur est survenue. Réessayez dans un instant." };
  }
}

function successMessage(decision: QuoteDecision): string {
  return decision === "accept"
    ? "Devis accepté. Vous pouvez maintenant le payer en ligne."
    : "Devis refusé. Merci de nous avoir répondu.";
}
