// Mise en page des textes juridiques (CGV, mentions légales) : articles numérotés, lisible à 360 px.
// `ToComplete` affiche un emplacement visible pour toute information que le client doit encore fournir.
import type { ReactNode } from "react";
import Container from "@/components/layout/Container";
import { RevealTitle } from "@/components/ui/Reveal";

export type LegalArticle = { id: string; title: string; body: ReactNode };

type LegalDocumentProps = {
  title: string;
  intro?: ReactNode;
  articles: readonly LegalArticle[];
};

/** Emplacement discret mais visible pour une information manquante. */
export function ToComplete({ label }: { label?: string }) {
  return (
    <span className="whitespace-nowrap rounded border border-dashed border-muted px-1.5 py-0.5 text-sm text-muted">
      [À compléter{label ? ` : ${label}` : ""}]
    </span>
  );
}

export default function LegalDocument({ title, intro, articles }: LegalDocumentProps) {
  return (
    <Container theme="light" as="main" className="pb-16">
      <p
        role="note"
        className="mb-6 rounded-lg border border-muted bg-surface px-4 py-3 text-sm text-text"
      >
        Version provisoire, à faire valider par un juriste avant mise en ligne.
      </p>
      <RevealTitle as="h1" hero className="font-display text-4xl uppercase leading-tight text-text sm:text-5xl">{title}</RevealTitle>
      {intro ? <div className="mt-4 max-w-3xl text-base leading-relaxed text-text">{intro}</div> : null}

      <nav aria-label="Sommaire" className="mt-8 max-w-3xl rounded-lg bg-surface p-4">
        <ol className="space-y-1 text-base text-text">
          {articles.map((a, i) => (
            <li key={a.id}>
              <a href={`#${a.id}`} className="underline decoration-neon underline-offset-4 hover:text-neon focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon">
                Article {i + 1} — {a.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 max-w-3xl space-y-10">
        {articles.map((a, i) => (
          <section key={a.id} id={a.id} aria-labelledby={`${a.id}-t`} data-reveal="fade" className="scroll-mt-24">
            <h2 id={`${a.id}-t`} className="font-display text-2xl uppercase text-text sm:text-3xl">
              <span className="text-neon" aria-hidden="true">{i + 1}. </span>
              <span className="sr-only">Article {i + 1} : </span>
              {a.title}
            </h2>
            <div className="mt-3 space-y-3 text-base leading-relaxed text-text [&_a]:underline [&_a]:decoration-neon [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc">
              {a.body}
            </div>
          </section>
        ))}
      </div>
    </Container>
  );
}
