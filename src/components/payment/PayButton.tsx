"use client";
// Bouton « Payer » : demande au serveur une page de paiement hébergée (Mobile Money, carte) puis y redirige.
// Le navigateur n'envoie que le type, la référence et, sans compte, le lien signé reçu à la création (gardé en mémoire).
// Aucun montant n'est envoyé : il est recalculé par le serveur. Le paiement n'est confirmé que par le webhook.
import { useState } from "react";
import Button from "@/components/ui/Button";
import { formatFCFA } from "@/lib/format";
import { payNow } from "@/server/payments-actions";

type Props = {
  kind: "order" | "booking" | "quote";
  reference: string;
  /** Lien de paiement sans compte (commande, réservation) ou jeton de suivi du devis. */
  token?: string;
  /** Montant affiché sur le bouton (indicatif : le serveur recalcule toujours). */
  amount?: number;
  /** Paiement d'un acompte (libellé « Payer l'acompte de … »). */
  deposit?: boolean;
  className?: string;
};

export default function PayButton({ kind, reference, token, amount, deposit = false, className = "" }: Props) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function onClick() {
    if (pending) return;
    setPending(true);
    setMessage("");
    try {
      const res = await payNow({ kind, reference, ...(token ? { token } : {}) });
      if (res.ok) {
        // Page hébergée par l'agrégateur (adresse vérifiée côté serveur).
        window.location.assign(res.checkoutUrl);
        return;
      }
      setMessage(res.message);
    } catch {
      setMessage("Connexion impossible. Vérifiez votre connexion et réessayez.");
    }
    setPending(false);
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <Button size="lg" onClick={onClick} disabled={pending} aria-busy={pending} className="w-full sm:w-auto">
        {pending ? "Ouverture du paiement…" : amount ? `Payer ${deposit ? "l'acompte de " : ""}${formatFCFA(amount)}` : "Payer en ligne"}
      </Button>
      <p className="text-sm text-muted">Orange Money, MTN MoMo, Moov Money, Wave ou carte bancaire, sur la page sécurisée de notre partenaire de paiement.</p>
      {message ? (
        <p role="alert" className="text-sm text-amber-300">
          {message}
        </p>
      ) : null}
    </div>
  );
}
