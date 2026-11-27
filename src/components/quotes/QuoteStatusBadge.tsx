// Pastille de statut d'un devis : point de couleur + texte (la couleur n'est jamais seule).
import { quoteStatusLabels, type QuoteStatusValue } from "@/lib/quotes/status";
import { statusBadgeClasses } from "@/lib/quotes/tracking";

export default function QuoteStatusBadge({ status }: { status: QuoteStatusValue }) {
  const c = statusBadgeClasses[status];
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${c.badge}`}>
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${c.dot}`} />
      {quoteStatusLabels[status]}
    </span>
  );
}
