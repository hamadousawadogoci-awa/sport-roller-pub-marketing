// Frise de suivi d'un devis : Demande reçue → Prix proposé → Accepté → Payé (ou Refusé).
import { formatDate } from "@/lib/format";
import type { TimelineStep } from "@/lib/quotes/tracking";

const dotClasses = {
  done: "border-neon bg-neon text-on-neon",
  current: "border-neon bg-bg text-neon",
  todo: "border-white/20 bg-bg text-muted",
  rejected: "border-red-400 bg-red-400 text-bg",
} as const;

const stateText = { done: "Étape terminée", current: "Étape en cours", todo: "À venir", rejected: "Demande refusée" } as const;

export default function QuoteTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol aria-label="Suivi du devis" className="space-y-4">
      {steps.map((s, i) => (
        <li key={s.key} aria-current={s.state === "current" ? "step" : undefined} className="flex gap-3">
          <span
            aria-hidden
            className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${dotClasses[s.state]}`}
          >
            {s.state === "done" ? "✓" : s.state === "rejected" ? "✕" : i + 1}
          </span>
          <div className="min-w-0">
            <p className={s.state === "todo" ? "text-muted" : "font-semibold"}>
              {s.label} <span className="sr-only">— {s.key === "CANCELLED" ? "Demande annulée" : stateText[s.state]}</span>
            </p>
            {s.date && s.state !== "todo" && <p className="text-sm text-muted">{formatDate(s.date, { weekday: undefined })}</p>}
            {s.reason && <p className="mt-1 break-words text-sm">Motif : {s.reason}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
