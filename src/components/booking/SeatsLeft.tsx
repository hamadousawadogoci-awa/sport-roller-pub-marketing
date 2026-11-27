// Places restantes d'un créneau : texte + couleur (jamais la couleur seule).
export default function SeatsLeft({ seatsLeft, capacity }: { seatsLeft: number; capacity: number }) {
  if (seatsLeft <= 0) return <span className="text-sm font-semibold text-red-300">Complet</span>;
  const few = seatsLeft <= Math.max(2, Math.ceil(capacity * 0.25));
  return (
    <span className={`text-sm font-semibold ${few ? "text-amber-300" : "text-neon-soft"}`}>
      {seatsLeft === 1 ? "Dernière place" : `${seatsLeft} places restantes`}
    </span>
  );
}
