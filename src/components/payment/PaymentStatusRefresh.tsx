"use client";
// Rafraîchit la page de retour tant que le paiement est « en attente » (la confirmation arrive par le webhook).
// Relecture serveur toutes les 5 s pendant 2 minutes, puis bouton manuel. Ne confirme jamais rien lui-même.
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import Button from "@/components/ui/Button";

const INTERVAL_MS = 5000;
const MAX_AUTO = 24;

export default function PaymentStatusRefresh() {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (count >= MAX_AUTO) return;
    const id = window.setTimeout(() => {
      startTransition(() => router.refresh());
      setCount((c) => c + 1);
    }, INTERVAL_MS);
    return () => window.clearTimeout(id);
  }, [count, router]);

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted" aria-live="polite">
        {count < MAX_AUTO ? "Cette page se met à jour toute seule." : "La confirmation prend plus de temps que prévu."}
      </p>
      <Button variant="outline" onClick={() => startTransition(() => router.refresh())} disabled={isPending}>
        {isPending ? "Actualisation…" : "Actualiser"}
      </Button>
    </div>
  );
}
