// Article d'actualité publié (texte brut : une ligne vide sépare les paragraphes). Brouillon ou inconnu → 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import ArticleCover from "@/components/ui/ArticleCover";
import Button from "@/components/ui/Button";
import { formatDate } from "@/lib/format";
import { getPublishedArticle } from "@/server/public-content";

type Params = { slug: string };

export const revalidate = 60;

// Aucune page construite à l'avance : chaque article est généré à sa première visite.
export function generateStaticParams(): Params[] {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article || article === "unavailable") return {};
  return {
    title: article.title,
    description: article.excerpt ?? article.content.slice(0, 155),
    alternates: { canonical: `/roller/actualites/${slug}` },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) notFound();

  const back = <Button href="/roller/actualites" variant="outline">Toutes les actualités</Button>;

  if (article === "unavailable") {
    return (
      <main data-theme="light">
        <PageHero eyebrow="Actualités" title="Article momentanément indisponible" actions={[]} />
        <Container as="section" className="py-12">
          <p className="mb-6 text-muted">Veuillez réessayer dans quelques instants.</p>
          {back}
        </Container>
      </main>
    );
  }

  return (
    <main data-theme="light">
      <PageHero eyebrow="Actualités" title={article.title} actions={[]} />
      <Container as="section" className="py-10">
        <article className="mx-auto max-w-2xl break-words">
          {article.publishedAt && (
            <time dateTime={article.publishedAt.toISOString()} className="text-sm text-muted">
              Publié le {formatDate(article.publishedAt, { weekday: undefined })}
            </time>
          )}
          {article.coverImage && (
            <ArticleCover
              src={article.coverImage}
              title={article.title}
              priority
              sizes="(min-width: 672px) 672px, 100vw"
              className="mt-4 rounded-2xl border border-white/10"
            />
          )}
          <div className="mt-6 space-y-4 leading-relaxed text-text">
            {article.content.split(/\r?\n\s*\r?\n/).map((paragraph, i) => (
              <p key={i} className="whitespace-pre-line">{paragraph}</p>
            ))}
          </div>
          <div className="mt-8">{back}</div>
        </article>
      </Container>
    </main>
  );
}
