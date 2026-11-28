// Message plein écran des pages 404 et erreur : code, titre, explication, actions.
import Container from "@/components/layout/Container";
import { RevealTitle } from "@/components/ui/Reveal";

type Props = { eyebrow: string; title: string; text: string; children: React.ReactNode };

export default function StatusMessage({ eyebrow, title, text, children }: Props) {
  return (
    <Container as="main" flush className="flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-neon">{eyebrow}</p>
      <RevealTitle as="h1" hero className="mt-3 text-5xl text-text sm:text-7xl">{title}</RevealTitle>
      <p className="mt-4 max-w-xl text-lg text-muted">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </Container>
  );
}
