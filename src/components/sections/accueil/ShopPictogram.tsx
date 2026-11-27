// Pictogrammes néon des rubriques de la boutique (décor, aria-hidden). Tracés fins, sans remplissage :
// ils seront remplacés par des photos produit sans changer la mise en page des tuiles.
export type ShopCategory = "rollers" | "protections" | "casques" | "roues";

function Shapes({ category }: { category: ShopCategory }) {
  switch (category) {
    case "rollers":
      return (
        <>
          <path d="M10 7H22V21L36 26Q40 28 40 32V35H10Z" />
          <path d="M10 14H22" />
          {[14, 21, 28, 35].map((cx) => (
            <circle key={cx} cx={cx} cy="40" r="3.2" />
          ))}
        </>
      );
    case "protections":
      return (
        <>
          <path d="M24 5L38 10V23C38 33 32 39 24 43C16 39 10 33 10 23V10Z" />
          <path d="M16 22H32M24 14V32" />
        </>
      );
    case "casques":
      return (
        <>
          <path d="M6 30C6 17 14 9 24 9C34 9 42 17 42 30Z" />
          <path d="M6 30L4 37H44L42 30" />
          <path d="M18 13L16 24M24 11V24M30 13L32 24" />
        </>
      );
    case "roues":
      return (
        <>
          <circle cx="24" cy="24" r="17" />
          <path d="M24 7V41M9.3 15.5L38.7 32.5M9.3 32.5L38.7 15.5" />
          <circle cx="24" cy="24" r="7" className="fill-surface" />
          <circle cx="24" cy="24" r="2" className="fill-neon" />
        </>
      );
  }
}

export default function ShopPictogram({ category }: { category: ShopCategory }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className="size-14 fill-none stroke-neon md:size-16"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Shapes category={category} />
    </svg>
  );
}
