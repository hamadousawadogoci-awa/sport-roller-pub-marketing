"use client";
// Boutons « Accepter » / « Refuser » d'un devis chiffré (espace client et lien de suivi sans compte).
// Chaque choix demande une confirmation (évite un appui accidentel sur mobile).
// Le navigateur n'envoie que la référence, le choix, le jeton de suivi éventuel et le motif facultatif d'un refus :
// aucun montant (le prix affiché est indicatif, le serveur relit tout en base et vérifie la propriété).
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import Button from "@/components/ui/Button";
import { formatFCFA } from "@/lib/format";
import { respondToQuote } from "@/server/quote-decisions-actions";

type Props = {
  reference: string;
  /** Prix affiché (indicatif). */
  price: number;
  /** Jeton du lien de suivi (visiteur sans compte). */
  token?: string;
  className?: string;
};

type Step = "choose" | "confirm-accept" | "confirm-reject";

/** Même limite que le serveur (CLIENT_REJECT_REASON_MAX de src/lib/quotes/decision.ts). */
const REASON_MAX = 500;

export default function QuoteDecision({ reference, price, token, className = "" }: Props) {
  const router = useRouter();
  const reasonId = useId();
  const [step, setStep] = useState<Step>("choose");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(decision: "accept" | "reject") {
    if (pending) return;
    setPending(true);
    setMessage("");
    try {
      const trimmed = reason.trim();
      const res = await respondToQuote({
        reference,
        decision,
        ...(token ? { token } : {}),
        ...(decision === "reject" && trimmed ? { reason: trimmed } : {}),
      });
      if (res.ok) {
        setSuccess(res.message);
        router.refresh();
        return;
      }
      setMessage(res.message);
    } catch {
      setMessage("Connexion impossible. Vérifiez votre connexion et réessayez.");
    }
    setPending(false);
  }

  if (success) {
    return (
      <p role="status" className={`text-sm text-neon ${className}`}>
        {success}
      </p>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {step === "choose" && (
        <>
          <p className="text-sm text-muted">Ce prix vous convient ? Acceptez le devis pour pouvoir le payer en ligne.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" onClick={() => setStep("confirm-accept")} className="w-full sm:w-auto">
              Accepter le devis
            </Button>
            <Button size="lg" variant="outline" onClick={() => setStep("confirm-reject")} className="w-full sm:w-auto">
              Refuser
            </Button>
          </div>
        </>
      )}

      {step === "confirm-accept" && (
        <div className="rounded-xl border border-neon/40 p-4">
          <p>
            Vous acceptez le devis {reference} pour <strong>{formatFCFA(price)}</strong>. Le paiement en ligne vous sera
            ensuite proposé.
          </p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" onClick={() => submit("accept")} disabled={pending} aria-busy={pending} className="w-full sm:w-auto">
              {pending ? "Envoi…" : "Confirmer l'acceptation"}
            </Button>
            <Button size="lg" variant="ghost" onClick={() => setStep("choose")} disabled={pending} className="w-full sm:w-auto">
              Annuler
            </Button>
          </div>
        </div>
      )}

      {step === "confirm-reject" && (
        <div className="rounded-xl border border-white/15 p-4">
          <p>Vous refusez le devis {reference}. Cette décision est définitive pour ce devis.</p>
          <label htmlFor={reasonId} className="mt-3 block text-sm text-muted">
            Motif (facultatif)
          </label>
          <textarea
            id={reasonId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={REASON_MAX}
            rows={3}
            className="mt-1 w-full rounded-lg border border-white/15 bg-bg p-3 text-base text-text focus:border-neon focus:outline-none"
          />
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" variant="outline" onClick={() => submit("reject")} disabled={pending} aria-busy={pending} className="w-full sm:w-auto">
              {pending ? "Envoi…" : "Confirmer le refus"}
            </Button>
            <Button size="lg" variant="ghost" onClick={() => setStep("choose")} disabled={pending} className="w-full sm:w-auto">
              Annuler
            </Button>
          </div>
        </div>
      )}

      {message ? (
        <p role="alert" className="text-sm text-amber-300">
          {message}
        </p>
      ) : null}
    </div>
  );
}
