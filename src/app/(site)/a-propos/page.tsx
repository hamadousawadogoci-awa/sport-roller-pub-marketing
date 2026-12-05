// À propos — textes : docs/contenue/infos-entreprise.md §2 (rien d'inventé).
import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import Button from "@/components/ui/Button";
import Photo from "@/components/ui/Photo";
import { chiffres } from "@/content/chiffres";
import { whatsappHref } from "@/content/contact";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "À propos : publicité terrain et roller à Abidjan",
  description:
    "Plus de 6 ans de distribution de flyers et de communication de terrain à Abidjan, des agents partout en Côte d'Ivoire et un réseau de plus de 50 coachs de roller.",
  alternates: { canonical: "/a-propos" },
};

const valeurs = [
  ["Professionnalisme", "Des campagnes préparées, cadrées et menées jusqu'au bout."],
  ["Proximité", "Des équipes présentes dans les quartiers, au contact direct du public."],
  ["Réactivité", "Une réponse rapide, WhatsApp en priorité."],
  ["Passion du sport", "Le roller est notre moteur, sur le terrain comme en cours."],
  ["Engagement sur le terrain", "Nos agents et nos coachs s'investissent à chaque mission."],
] as const;

export default function Page() {
  return (
    <main data-theme="light">
      <PageHero
        eyebrow="À propos"
        title="Votre visibilité sur le terrain et votre passion du roller"
        lead="Partout à Abidjan et en Côte d'Ivoire : publicité terrain, street marketing, cours de roller et boutique de matériel."
        whatsappMessage="Bonjour, je souhaite en savoir plus sur vos services."
      />

      <Container as="section" className="grid items-center gap-10 py-12 md:grid-cols-2">
        <div className="space-y-4 text-base leading-relaxed text-muted">
          <RevealTitle as="h2" className="text-4xl text-text">Qui sommes-nous</RevealTitle>
          <p>
            SPORT ROLLER PUB MARKETING accompagne les entreprises, les marques, les organisateurs d&apos;événements et
            les particuliers à travers des prestations de publicité terrain, de street marketing, de distribution de
            flyers et d&apos;activation de marque.
          </p>
          <p>
            L&apos;entreprise propose également des cours et du coaching de roller, à domicile ou en groupe, ainsi
            qu&apos;une boutique de matériel de roller.
          </p>
          <p>
            Nous avons au moins <strong className="text-text">6 ans d&apos;expérience</strong> dans la distribution de
            flyers et les opérations de communication de terrain.
          </p>
        </div>
        <Photo
          base="/images/services/equipe-agents-rollers-03"
          alt="Une équipe d'agents en rollers pose avec les supports d'une campagne publicitaire à Abidjan."
          width={1080}
          height={810}
          sizes="(min-width: 768px) 50vw, 100vw"
          className="w-full rounded-2xl border border-white/10 object-cover"
        />
      </Container>

      <Container as="section" className="py-8">
        <RevealTitle as="h2" className="text-4xl text-text">Ce qui nous distingue</RevealTitle>
        <p className="mt-4 max-w-3xl leading-relaxed text-muted">
          Une capacité d&apos;intervention dans toutes les communes d&apos;Abidjan et sur l&apos;ensemble du territoire
          ivoirien, avec des équipes d&apos;agents de terrain et un réseau de plus de 50 coachs de roller. Chaque
          campagne est organisée selon les objectifs et les besoins du client.
        </p>
        <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {chiffres.map((c) => (
            <li key={c.label} className="rounded-2xl border border-white/10 bg-surface p-4">
              <p className="font-[family-name:var(--font-display)] text-4xl text-neon sm:text-5xl">
                {new Intl.NumberFormat("fr-FR").format(c.value)}
                {c.suffix}
              </p>
              <p className="mt-1 text-sm text-muted">{c.label}</p>
            </li>
          ))}
        </ul>
      </Container>

      <Container as="section" className="py-12">
        <RevealTitle as="h2" className="text-4xl text-text">Nos valeurs</RevealTitle>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {valeurs.map(([titre, texte]) => (
            <li key={titre} className="rounded-2xl border border-white/10 bg-surface p-5">
              <h3 className="text-2xl text-text">{titre}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{texte}</p>
            </li>
          ))}
        </ul>
      </Container>

      <Container as="section" className="py-8">
        <div className="rounded-2xl border border-neon/40 bg-surface p-6 sm:p-10">
          <RevealTitle as="h2" className="text-3xl text-text sm:text-4xl">Un projet, une question ?</RevealTitle>
          <p className="mt-2 text-muted">Parlons-en : réponse rapide sur WhatsApp, devis sans engagement.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href="/pub/devis" size="lg">Demander un devis</Button>
            <Button href={whatsappHref("Bonjour, je souhaite en savoir plus sur vos services.")} variant="outline" size="lg" target="_blank" rel="noopener noreferrer">
              Écrire sur WhatsApp
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted">
            Ou découvrez <Link href="/pub" className="text-neon underline underline-offset-4">la publicité terrain</Link>{" "}
            et <Link href="/roller" className="text-neon underline underline-offset-4">les cours de roller</Link>.
          </p>
        </div>
      </Container>
    </main>
  );
}
