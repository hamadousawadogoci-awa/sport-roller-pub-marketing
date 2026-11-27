// Affichage d'un tarif en FCFA (montant venant du serveur, jamais calculé ici).
import { formatFCFA } from "@/lib/format";

type Props = { amount?: number | null; unit?: string; fallback?: string; className?: string };

export default function PriceTag({ amount, unit, fallback = "Tarif sur demande", className = "" }: Props) {
  if (amount === undefined || amount === null) return <p className={`text-muted ${className}`.trim()}>{fallback}</p>;
  return (
    <p className={`text-text ${className}`.trim()}>
      <span className="font-[family-name:var(--font-display)] text-4xl text-neon">{formatFCFA(amount)}</span>
      {unit && <span className="text-muted"> {unit}</span>}
    </p>
  );
}
