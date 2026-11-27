// Envoi d'emails via l'API Resend (appel HTTP direct, aucune dépendance). Côté serveur uniquement.
// Tant que RESEND_API_KEY ou EMAIL_FROM est vide, rien n'est envoyé : la fonction renvoie "skipped"
// et les notifications restent PENDING (elles pourront être renvoyées plus tard).

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  /** Évite un double envoi si la même notification est retentée (en-tête Idempotency-Key de Resend). */
  idempotencyKey?: string;
};

export type EmailResult =
  | { status: "sent"; providerId: string | null }
  | { status: "skipped"; reason: string }
  | { status: "failed"; error: string };

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 8000;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { status: "skipped", reason: "RESEND_API_KEY ou EMAIL_FROM non renseigné" };

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(message.idempotencyKey ? { "Idempotency-Key": message.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) {
      // Le détail reste dans la base (colonne error), jamais affiché au client.
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      return { status: "failed", error: `Resend ${res.status} ${detail}`.trim() };
    }
    const json = (await res.json().catch(() => null)) as { id?: unknown } | null;
    return { status: "sent", providerId: typeof json?.id === "string" ? json.id : null };
  } catch (e) {
    return { status: "failed", error: e instanceof Error ? e.message.slice(0, 300) : "Erreur inconnue" };
  }
}
