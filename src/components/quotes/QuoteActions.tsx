// Actions possibles sur un devis côté client (composant serveur), partagées par l'espace client et le lien de suivi :
// - PRICED et encore valable : « Accepter » / « Refuser » ;
// - ACCEPTED et encore valable : bouton « Payer » (si le paiement en ligne est ouvert) ;
// - devis expiré : invitation à nous écrire. Rien pour les autres statuts.
// Tout est revérifié côté serveur par les actions (propriété, statut, validité, montant relu en base).
import PayButton from "@/components/payment/PayButton";
import QuoteDecision from "@/components/quotes/QuoteDecision";
import { isOnlinePaymentEnabled } from "@/lib/payment/config";
import { isQuoteExpired, showDecisionButtons, showQuotePayButton } from "@/lib/quotes/decision";
import type { QuoteStatusValue } from "@/lib/quotes/status";

type Props = {
  quote: { reference: string; status: QuoteStatusValue; price: number | null; validUntil: Date | null; depositAmount?: number | null };
  /** Jeton du lien de suivi (visiteur sans compte) ; absent dans l'espace client (la session fait foi). */
  token?: string;
};

const note = "mt-3 text-sm text-muted";

export default function QuoteActions({ quote, token }: Props) {
  const { reference, status, price, validUntil } = quote;
  if (price === null || (status !== "PRICED" && status !== "ACCEPTED")) return null;

  if (isQuoteExpired(validUntil)) {
    return <p className={note}>La validité de ce devis est dépassée. Écrivez-nous sur WhatsApp en rappelant votre référence pour le mettre à jour.</p>;
  }
  if (showDecisionButtons(status, price, validUntil)) {
    return <QuoteDecision reference={reference} price={price} token={token} className="mt-4" />;
  }
  if (showQuotePayButton(status, price, validUntil)) {
    return isOnlinePaymentEnabled() ? (
      // Devis instantané : seul l'acompte se paie en ligne (montant relu en base par le serveur).
      <PayButton kind="quote" reference={reference} token={token} amount={quote.depositAmount ?? price} deposit={Boolean(quote.depositAmount)} className="mt-4" />
    ) : (
      <p className={note}>
        Vous avez accepté ce devis. Le paiement en ligne n&apos;est pas encore disponible : contactez-nous sur WhatsApp en
        rappelant votre référence pour le règlement.
      </p>
    );
  }
  return null;
}
