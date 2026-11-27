// Notifications client et entreprise (CLAUDE.md §7 règle 8). Côté serveur uniquement.
// Volontairement SANS "use server" : ces fonctions ne doivent pas être appelables depuis le navigateur.
//
// Convention : une notification = une ligne `notifications` créée PENDING dans la même transaction
// que l'objet concerné, puis envoyée après coup. `meta.audience` dit à qui elle s'adresse
// ("company" ou "client"), car un client sans compte a aussi profileId = null.
import { entreprise } from "@/content/contact";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";

export type NotificationAudience = "company" | "client";

/** Adresse qui reçoit les notifications de l'entreprise (surcharge possible par ADMIN_NOTIFICATION_EMAIL). */
export function companyNotificationEmail(): string {
  return process.env.ADMIN_NOTIFICATION_EMAIL || entreprise.email;
}

/**
 * Tente d'envoyer les notifications EMAIL encore PENDING de la liste.
 * - email non configuré → elles restent PENDING (aucune écriture) ;
 * - succès → SENT + sentAt ; échec → FAILED + erreur (jamais montrée au client).
 * Ne lève jamais d'exception : une notification ratée ne doit pas faire échouer la demande.
 * `textOverrides` (id → texte) : texte envoyé à la place du texte enregistré, gardé en mémoire seulement
 * (ex. email du client avec le lien secret de suivi, qui ne doit jamais être écrit en base).
 */
export async function deliverNotifications(
  ids: readonly string[],
  textOverrides?: Readonly<Record<string, string>>,
): Promise<void> {
  if (ids.length === 0) return;
  try {
    const pending = await db.notification.findMany({
      where: { id: { in: [...ids] }, status: "PENDING", channel: "EMAIL" },
    });
    const replyTo = companyNotificationEmail();
    for (const n of pending) {
      const result = await sendEmail({
        to: n.recipient,
        subject: n.subject ?? entreprise.nom,
        text: textOverrides?.[n.id] ?? n.body,
        idempotencyKey: `notification-${n.id}`,
        replyTo: (n.meta as { audience?: string } | null)?.audience === "client" ? replyTo : undefined,
      });
      if (result.status === "skipped") continue;
      await db.notification.update({
        where: { id: n.id },
        data:
          result.status === "sent"
            ? { status: "SENT", sentAt: new Date(), error: null }
            : { status: "FAILED", error: result.error.slice(0, 500) },
      });
    }
  } catch (e) {
    console.error("[notifications] envoi impossible :", e instanceof Error ? e.message : e);
  }
}
