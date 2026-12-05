// Contact — coordonnées : src/content/contact.ts (source : infos-entreprise.md §1).
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import ContactForm from "@/components/forms/ContactForm";
import Button from "@/components/ui/Button";
import { emailHref, entreprise, phoneHref, whatsappHref } from "@/content/contact";
import { faq } from "@/content/faq";
import { RevealTitle } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "Contact : WhatsApp, téléphone et email, Abidjan",
  description:
    "Contactez SPORT ROLLER PUB MARKETING à Cocody, Abidjan : WhatsApp en priorité, téléphone, email ou formulaire. Réponse rapide, disponibles toute l'année.",
  alternates: { canonical: "/contact" },
};

export default function Page() {
  return (
    <main data-theme="light">
      <PageHero
        eyebrow="Contact"
        title="Parlons de votre projet"
        lead={`${entreprise.reponse} ${entreprise.disponibilite}`}
        actions={[]}
      />

      <Container as="section" className="grid gap-10 py-12 lg:grid-cols-2">
        <div className="space-y-6">
          <Button href={whatsappHref("Bonjour, j'ai une question.")} size="lg" target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
            WhatsApp : {entreprise.whatsapp.display}
          </Button>
          <dl className="space-y-4 text-base">
            <div>
              <dt className="text-sm uppercase tracking-widest text-muted">Téléphone</dt>
              <dd><a href={phoneHref} className="inline-flex min-h-11 items-center text-text hover:text-neon">{entreprise.phone.display}</a></dd>
            </div>
            <div>
              <dt className="text-sm uppercase tracking-widest text-muted">Email (recommandé pour les entreprises)</dt>
              <dd><a href={emailHref} className="inline-flex min-h-11 items-center break-all text-text hover:text-neon">{entreprise.email}</a></dd>
            </div>
            <div>
              <dt className="text-sm uppercase tracking-widest text-muted">Où nous trouver</dt>
              <dd className="text-text">
                {entreprise.address.locality}, {entreprise.address.city}
                <span className="block text-sm text-muted">{entreprise.address.repere}</span>
              </dd>
            </div>
            <div>
              <dt className="text-sm uppercase tracking-widest text-muted">Disponibilité</dt>
              <dd className="text-text">{entreprise.disponibilite}</dd>
            </div>
          </dl>
        </div>

        <section aria-labelledby="form-titre" className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-8">
          <RevealTitle as="h2" id="form-titre" className="mb-5 text-3xl text-text">Écrivez-nous</RevealTitle>
          <ContactForm />
        </section>
      </Container>

      <Container as="section" className="py-8">
        <RevealTitle as="h2" className="text-4xl text-text">Questions fréquentes</RevealTitle>
        <div className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10 bg-surface">
          {faq.map((item) => (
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
