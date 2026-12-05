// Cours de roller : formules, tarifs, lieux, FAQ cours. Source : infos-entreprise.md §4 et §9.
import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import Button from "@/components/ui/Button";
import PriceTag from "@/components/ui/PriceTag";
import { cours as coursStatiques, ageMinimumCours, fraisInscriptionFCFA, lieuxCoursCollectifs, niveaux } from "@/content/cours";
import { faq } from "@/content/faq";
import { formatFCFA } from "@/lib/format";
import { getPublicCourses } from "@/server/public-content";
import { RevealTitle } from "@/components/ui/Reveal";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const tarifs = (await getPublicCourses())
    .filter((c) => c.prixFCFA !== undefined)
    .map((c) => `${c.nom} : ${formatFCFA(c.prixFCFA as number)}${c.unite ? ` ${c.unite}` : ""}`);
  return {
    title: "Cours de roller à Abidjan : tarifs et formules",
    description: `Cours de roller à Abidjan dès ${ageMinimumCours} ans. ${tarifs.length ? `${tarifs.join(", ")}.` : "À domicile, individuel et en groupe."}`,
    alternates: { canonical: "/roller/cours" },
  };
}

const faqCours = faq.filter((f) =>
  ["âge", "cours collectifs", "cours à domicile", "cours individuel", "cours en groupe"].some((k) => f.q.includes(k)),
);

export default async function Page() {
  const cours = await getPublicCourses();
  // La FAQ cite des tarifs écrits en dur : on la masque pour ces questions dès qu'un tarif a changé en base.
  const tarifsInchanges = coursStatiques.every((s) => cours.find((c) => c.slug === s.slug)?.prixFCFA === s.prixFCFA);
  const questions = faqCours.filter((f) => tarifsInchanges || !f.q.startsWith("Combien"));
  return (
    <main data-theme="light">
      <PageHero
        eyebrow="Cours de roller"
        title="Nos formules, un seul but : rouler"
        lead={`Pour enfants et adultes, dès ${ageMinimumCours} ans. Niveaux : ${niveaux.join(", ").toLowerCase()}.`}
        actions={[{ href: "/roller/reservation", label: "Réserver un cours" }]}
      />

      <Container as="section" className="py-12">
        <ul className="grid gap-4 md:grid-cols-2">
          {cours.map((c) => (
            <li key={c.slug} id={c.slug} className="scroll-mt-24 rounded-2xl border border-white/10 bg-surface p-6">
              <RevealTitle as="h2" className="text-3xl text-text">{c.nom}</RevealTitle>
              <p className="mt-2 leading-relaxed text-muted">{c.description}</p>
              <PriceTag amount={c.prixFCFA} unit={c.unite} className="mt-4" />
              <div className="mt-4">
                <Button href={`/roller/reservation?formule=${c.slug}`} variant="outline" size="sm">
                  Réserver
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-muted">
          Frais d&apos;inscription : <strong className="text-text">{formatFCFA(fraisInscriptionFCFA)}</strong>.
        </p>
      </Container>

      <Container as="section" className="py-8">
        <RevealTitle as="h2" className="text-4xl text-text">Lieux des cours en groupe</RevealTitle>
        <p className="mt-3 max-w-2xl text-muted">
          Cours collectifs le samedi et le dimanche, selon le planning de chaque zone.
        </p>
        <ul className="mt-5 flex flex-wrap gap-2">
          {lieuxCoursCollectifs.map((l) => (
            <li key={l.slug}>
              <Link
                href={`/zones/${l.slug}`}

                className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-surface px-4 text-sm font-semibold text-text transition-colors hover:border-neon hover:text-neon"
              >
                {l.nom}
              </Link>
            </li>
          ))}
        </ul>
      </Container>

      <Container as="section" className="py-12">
        <RevealTitle as="h2" className="text-4xl text-text">Questions sur les cours</RevealTitle>
        <div className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10 bg-surface">
          {questions.map((item) => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-text">
                {item.q}
                <span aria-hidden className="text-neon transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </main>
  );
}
