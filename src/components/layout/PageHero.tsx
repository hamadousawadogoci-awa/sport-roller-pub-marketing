// En-tête commun des pages vitrine : surtitre, H1 néon, accroche et boutons (devis + WhatsApp par défaut).
import Button from "@/components/ui/Button";
import { heroRiseStyle, RevealTitle } from "@/components/ui/Reveal";
import Container from "./Container";
import { whatsappHref } from "@/content/contact";

type Action = { href: string; label: string; external?: boolean };

type PageHeroProps = {
  eyebrow?: string;
  title: string;
  lead?: string;
  /** Remplace les boutons par défaut ; `[]` pour n'en afficher aucun */
  actions?: Action[];
  whatsappMessage?: string;
};

export default function PageHero({ eyebrow, title, lead, actions, whatsappMessage }: PageHeroProps) {
  const buttons: Action[] = actions ?? [
    { href: "/pub/devis", label: "Demander un devis" },
    { href: whatsappHref(whatsappMessage), label: "Écrire sur WhatsApp", external: true },
  ];

  return (
    <header className="border-b border-white/10 bg-gradient-to-b from-surface/70 to-transparent">
      <Container flush className="py-14 sm:py-20">
        {eyebrow && <p className="reveal-anim-rise mb-3 text-sm font-semibold uppercase tracking-widest text-neon">{eyebrow}</p>}
        <RevealTitle as="h1" hero className="max-w-3xl text-5xl text-text sm:text-7xl">{title}</RevealTitle>
        {lead && <p className="reveal-anim-rise mt-5 max-w-2xl text-lg leading-relaxed text-muted" style={heroRiseStyle(0.2)}>{lead}</p>}
        {buttons.length > 0 && (
          <div className="reveal-anim-rise mt-8 flex flex-wrap gap-3" style={heroRiseStyle(0.3)}>
            {buttons.map((b, i) => (
              <Button
                key={b.href}
                href={b.href}
                size="lg"
                variant={i === 0 ? "primary" : "outline"}
                {...(b.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                {b.label}
              </Button>
            ))}
          </div>
        )}
      </Container>
    </header>
  );
}
