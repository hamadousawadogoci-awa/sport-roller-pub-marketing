// Décor flottant autour de la roue : flyers, cartes de visite, tickets roller, feuille à sceau (sans aucun texte).
import "./floating-goods.css";

const SHAPES = {
  flyer: { box: "0 0 60 80", d: "M4 4h40l12 12v60H4zM44 4v12h12M12 16h24M12 26h36M12 34h36M12 42h28M12 52h36v16H12z" },
  card: { box: "0 0 90 56", d: "M8 4h74a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4zM22 14a7 7 0 1 0 .1 0M38 18h38M38 26h26M14 40h62" },
  ticket: {
    box: "0 0 100 50",
    d: "M4 4h92v14a7 7 0 0 0 0 14v14H4V32a7 7 0 0 0 0-14zM70 6v6M70 18v6M70 30v6M70 42v3M18 15h14v11l12 4v6H18zM23 39a3 3 0 1 0 .1 0M38 39a3 3 0 1 0 .1 0M52 18h10M52 28h10M80 18h8M80 28h8",
  },
  sheet: {
    box: "0 0 90 66",
    d: "M4 4h82v58H4zM10 10h70v46H10zM28 20h34M20 29h50M24 36h42M66 40a7 7 0 1 0 .1 0M66 44a3 3 0 1 0 .1 0M62 52l-3 9 5-2 3 4 2-9",
  },
} as const;

// Les quatre premiers sont aussi ceux affichés sur mobile.
const ITEMS: readonly (keyof typeof SHAPES)[] = ["flyer", "ticket", "card", "sheet", "ticket", "flyer", "sheet", "card"];

export default function FloatingGoods() {
  return (
    <div aria-hidden="true" className="fg">
      {ITEMS.map((shape, i) => (
        <span key={i} className="fg-item">
          <svg viewBox={SHAPES[shape].box} focusable="false">
            <path d={SHAPES[shape].d} />
          </svg>
        </span>
      ))}
    </div>
  );
}
