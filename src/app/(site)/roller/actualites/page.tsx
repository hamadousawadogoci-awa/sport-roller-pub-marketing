// Actualités roller : articles publiés depuis l'administration (brouillons invisibles).
import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import ArticleCover from "@/components/ui/ArticleCover";
import Button from "@/components/ui/Button";
import { formatDate } from "@/lib/format";
import { getPublishedArticles } from "@/server/public-content";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Actualités roller à Abidjan",
  description: "Les actualités de SPORT ROLLER PUB MARKETING : événements, cours et vie du roller à Abidjan.",
  alternates: { canonical: "/roller/actualites" },
};

export default async function Page() {
  const articles = await getPublishedArticles();

  return (
    <main data-theme="light">
      <PageHero eyebrow="Actualités" title="Les actualités roller" actions={[]} />
      <Container as="section" className="py-12">
        {articles.length === 0 ? (
          <>
            <p className="max-w-2xl text-lg text-muted">
              Aucun article n&apos;est disponible pour le moment. En attendant, découvrez nos cours ou posez-nous vos questions.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button href="/roller/cours" size="lg">Voir les cours</Button>
              <Button href="/contact" variant="outline" size="lg">Nous contacter</Button>
            </div>
          </>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/roller/actualites/${a.slug}`}
                  className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface transition-colors hover:border-neon"
                >
                  {a.coverImage && (
                    <ArticleCover src={a.coverImage} title={a.title} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    {a.publishedAt && (
                      <time dateTime={a.publishedAt.toISOString()} className="text-sm text-muted">
                        {formatDate(a.publishedAt, { weekday: undefined })}
                      </time>
                    )}
                    <h2 className="mt-1 break-words text-2xl text-text">{a.title}</h2>
                    {a.excerpt && <p className="mt-2 text-sm leading-relaxed text-muted">{a.excerpt}</p>}
                    <span className="mt-auto pt-4 text-sm font-semibold text-neon">Lire l&apos;article →</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </main>
  );
}
