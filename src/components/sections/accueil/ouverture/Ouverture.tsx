// Ouverture animée de l'accueil (≤ 3 s, une fois par session) : « la roue trace le nom ».
// Composant serveur : roue et nom en SVG, animés en CSS (ouverture.css) ; ouverture-script.ts décide s'il faut
// la jouer, dessine les flyers (canvas 2D) et la ferme. Masquée par défaut : sans JavaScript, en niveau lite
// ou en mouvement réduit, la page s'affiche directement. La page se charge normalement dessous.
import type { CSSProperties } from "react";
import OuvertureScript from "./OuvertureScript";
import "./ouverture.css";

function Word({ text, delay, tone }: { text: string; delay: number; tone: "plain" | "neon" | "poster" }) {
  const long = text.length > 7;
  return (
    <div className={`ouv-word ouv-word--${tone}`} style={{ "--d": `${delay}s` } as CSSProperties}>
      <svg viewBox="0 0 320 84" focusable="false">
        {tone === "poster" && <rect x="78" y="3" width="164" height="78" rx="6" />}
        <text x="160" y="72" textAnchor="middle" textLength={long ? 300 : undefined} lengthAdjust="spacingAndGlyphs">
          {text}
        </text>
      </svg>
    </div>
  );
}

function Wheel() {
  return (
    <svg className="ouv-wheel" viewBox="0 0 64 64" focusable="false" fill="none">
      <circle cx="32" cy="32" r="28" strokeWidth="6" />
      <circle cx="32" cy="32" r="20" strokeWidth="1.5" />
      <path d="M32 12v13M32 39v13M12 32h13M39 32h13M18 18l9 9M37 37l9 9M46 18l-9 9M27 37l-9 9" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="7" strokeWidth="3" />
    </svg>
  );
}

export default function Ouverture() {
  return (
    <>
      <p className="sr-only">SPORT ROLLER PUB MARKETING</p>
      <div id="ouverture" className="ouv" suppressHydrationWarning>
        <div className="ouv-pane ouv-pane--top" aria-hidden="true">
          <div className="ouv-name">
            <Word text="SPORT" delay={0.9} tone="plain" />
            <Word text="ROLLER" delay={1.15} tone="neon" />
          </div>
        </div>
        <div className="ouv-pane ouv-pane--bottom" aria-hidden="true">
          <div className="ouv-name">
            <Word text="PUB" delay={1.4} tone="poster" />
            <Word text="MARKETING" delay={1.65} tone="plain" />
          </div>
        </div>
        <div className="ouv-road" aria-hidden="true">
          <div className="ouv-trace" />
          <div className="ouv-runner">
            <Wheel />
          </div>
        </div>
        <canvas className="ouv-flyers" aria-hidden="true" suppressHydrationWarning />
        <button type="button" className="ouv-skip">
          Passer
        </button>
      </div>
      <OuvertureScript />
    </>
  );
}
