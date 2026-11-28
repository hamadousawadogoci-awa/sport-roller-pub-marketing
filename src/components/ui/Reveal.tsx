// Apparition des titres et des textes. Composants sans état (utilisables côté serveur) : ils ne font que
// poser le balisage ; le mouvement est assuré par src/components/layout/RevealDriver.tsx (montée dans le layout).
//
//  - RevealTitle hero : titre du haut de page, révélation mot par mot en CSS pur (démarre tout de suite, ~0,8 s).
//  - RevealTitle      : titre de section, mot par mot quand il entre à l'écran (piloté par GSAP).
//  - Reveal           : bloc de texte ou liste, fondu + légère montée (stagger = les éléments d'une liste, un par un).
//
// Le texte reste du vrai texte dans le HTML, et visible sans JavaScript ni animation : rien n'est masqué
// dans le HTML du serveur. Les mots sont de simples <span> séparés par de vrais espaces : les lecteurs
// d'écran lisent le titre normalement, mot après mot, jamais lettre par lettre.
import { Children, Fragment, type CSSProperties, type ElementType, type ReactNode } from "react";

type TitleTag = "h1" | "h2" | "h3";

type RevealTitleProps = {
  as?: TitleTag;
  /** Titre au-dessus de la ligne de flottaison : animation CSS immédiate au lieu du défilement */
  hero?: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
};

/** Total maximal de l'échelonnement des mots d'un titre du haut de page (durée totale ≈ 0,8 s). */
const HERO_STAGGER_TOTAL = 0.28;

function textOf(children: ReactNode): string | null {
  const parts = Children.toArray(children);
  if (!parts.every((p) => typeof p === "string" || typeof p === "number")) return null;
  return parts.join("").trim();
}

export function RevealTitle({ as: Tag = "h2", hero = false, id, className, children }: RevealTitleProps) {
  const text = textOf(children);
  // Contenu avec éléments imbriqués : on ne découpe pas, le titre s'affiche tel quel
  if (!text) return <Tag id={id} className={className}>{children}</Tag>;

  const words = text.split(/\s+/);
  const step = words.length > 1 ? Math.min(0.04, HERO_STAGGER_TOTAL / (words.length - 1)) : 0;

  return (
    <Tag id={id} className={className} data-reveal={hero ? undefined : "title"}>
      {words.map((word, i) => (
        <Fragment key={i}>
          {i > 0 ? " " : null}
          <span className="reveal-mask">
            <span
              className={`reveal-word inline-block ${hero ? "reveal-anim-word" : ""}`}
              style={hero ? ({ "--reveal-delay": `${(0.04 + i * step).toFixed(3)}s` } as CSSProperties) : undefined}
            >
              {word}
            </span>
          </span>
        </Fragment>
      ))}
    </Tag>
  );
}

type RevealProps = {
  as?: ElementType;
  /** Anime les enfants directs (éléments d'une liste) l'un après l'autre au lieu du bloc entier */
  stagger?: boolean;
  className?: string;
  children: ReactNode;
};

export function Reveal({ as: Tag = "div", stagger = false, className, children }: RevealProps) {
  return (
    <Tag className={className} data-reveal={stagger ? "stagger" : "fade"}>
      {children}
    </Tag>
  );
}

/** Style d'une montée au premier affichage (chapô, boutons du haut de page), avec un petit retard. */
export function heroRiseStyle(delay: number): CSSProperties {
  return { "--reveal-delay": `${delay}s` } as CSSProperties;
}
