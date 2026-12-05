// Fond unique de tout le site, dessiné au trait (patineurs, skateur, lignes de vitesse, flyers) : décor pur,
// composant serveur monté une seule fois dans le layout racine (il ne redémarre pas entre les pages).
// Chaque figure est un calque HTML : seul son `transform` / `opacity` est animé (hero.css), sans repeindre le SVG.
function Figure({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className={`hero-fig hero-fig--${name}`}>
      <svg viewBox="0 0 120 120" focusable="false">
        {children}
      </svg>
    </div>
  );
}

export default function SiteBackdrop() {
  return (
    <div aria-hidden="true" className="site-backdrop">
      {/* Trajectoires au sol */}
      <svg className="hero-curves" viewBox="0 0 800 400" preserveAspectRatio="none" focusable="false">
        <path d="M-20 340C140 340 190 250 330 262S560 372 820 250" />
        <path d="M-20 372C170 372 250 300 400 312S650 392 820 318" strokeDasharray="14 12" />
      </svg>

      {/* Patineur en pleine poussée */}
      <Figure name="skater">
        <circle cx="76" cy="20" r="9" />
        <path d="M68 17q8-12 17 0M71 30 56 62M68 38 90 48 104 40M66 40 46 40 34 52M56 62 76 76 70 96M56 62 40 78 18 86" />
        <path d="M60 97h22v5H60zM10 83l18 8-2 5-18-8z" />
        <circle cx="64" cy="108" r="4" />
        <circle cx="78" cy="108" r="4" />
        <circle cx="9" cy="94" r="4" />
        <circle cx="21" cy="100" r="4" />
        <path d="M2 38h26M0 52h18M6 66h24" />
      </Figure>

      {/* Skateur en plein saut */}
      <Figure name="jumper">
        <circle cx="60" cy="18" r="9" />
        <path d="M60 28 56 58M59 36 34 30 24 18M59 36 82 42 96 30M56 58 76 70 70 86M56 58 38 68 46 84" />
        <path d="M24 82q4 8 14 8l44 4q10 1 14-6" />
        <circle cx="42" cy="99" r="4" />
        <circle cx="78" cy="101" r="4" />
        <path d="M18 108q10 6 20 6M88 112q10-2 16-8" />
      </Figure>

      {/* Patineuse ou patineur en roue libre */}
      <Figure name="glider">
        <circle cx="64" cy="26" r="9" />
        <path d="M60 36 52 66M58 44 40 58 42 74M58 44 78 56 90 52M52 66 66 82 60 98M52 66 50 84 38 98" />
        <path d="M50 99h22v5H50zM28 99h22v5H28z" />
        <circle cx="54" cy="110" r="4" />
        <circle cx="68" cy="110" r="4" />
        <circle cx="32" cy="110" r="4" />
        <circle cx="45" cy="110" r="4" />
        <path d="M4 54h22M10 68h16M0 82h20" />
      </Figure>

      <Figure name="flyer-a">
        <path d="M34 22h40l12 14v60H34zM74 22v14h12M44 46h32M44 62h32M44 76h20" />
      </Figure>
      <Figure name="flyer-b">
        <path d="M34 22h40l12 14v60H34zM74 22v14h12M44 46h32M44 62h32M44 76h20" />
      </Figure>
    </div>
  );
}
