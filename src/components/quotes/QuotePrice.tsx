// Prix d'un devis : montant seulement si l'entreprise l'a chiffré ; l'acompte n'est jamais affiché.
import { formatFCFA } from "@/lib/format";
import { priceFallbackText } from "@/lib/quotes/tracking";
import type { QuoteStatusValue } from "@/lib/quotes/status";

export default function QuotePrice({ status, price }: { status: QuoteStatusValue; price: number | null }) {
  if (price === null) return <span className="text-muted">{priceFallbackText(status)}</span>;
  return <span className="font-semibold text-neon">{formatFCFA(price)}</span>;
}
