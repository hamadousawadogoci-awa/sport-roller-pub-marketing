// Notifications de la séquence « moment » (style notification de téléphone) : les 8 phrases validées, une carte chacune.
// Une seule carte est visible à la fois : elle glisse depuis le haut, reste 4 s, repart, puis la suivante (boucle gérée par
// moment-timeline). Toute la carte ouvre WhatsApp avec un message pré-rempli. Numéro : src/content/contact.ts (source unique).
// Seule la carte capte le toucher (le conteneur laisse passer le défilement). Version fixe (mouvement réduit, sans JS,
// écran bas) : cartes empilées et cliquables, sans mouvement. Phrases en vrai texte dans le HTML (Google, lecteurs d'écran).
import { WhatsAppIcon } from "@/components/ui/ContactIcons";
import { entreprise, whatsappHref } from "@/content/contact";
import { MOMENT_MESSAGES } from "@/content/moment-textes";

export default function MomentFil() {
  return (
    <div
      data-thread=""
      className="pointer-events-none absolute inset-x-0 top-[4.75rem] z-[305] mx-auto w-[min(92vw,24rem)] calm:static calm:top-auto calm:px-0 short:static short:top-auto"
    >
      {/* Liste complète des phrases pour les lecteurs d'écran (une seule carte est visible à la fois) */}
      <ul className="sr-only calm:hidden short:hidden">
        {MOMENT_MESSAGES.map((m) => (
          <li key={m.texte}>{m.texte}</li>
        ))}
      </ul>
      <ul className="relative h-[6.75rem] calm:flex calm:h-auto calm:flex-col calm:gap-3 short:flex short:h-auto short:flex-col short:gap-3">
        {MOMENT_MESSAGES.map((m) => (
          <li
            key={m.texte}
            data-notif=""
            className="invisible absolute inset-x-0 top-0 opacity-0 calm:visible calm:static calm:opacity-100 short:visible short:static short:opacity-100"
          >
            <a
              href={whatsappHref(`Bonjour, je vous écris depuis votre site à propos de : ${m.sujet}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-white/10 bg-surface/95 p-3 text-left shadow-[0_8px_30px_rgba(0,0,0,0.6)] backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon"
            >
              <span aria-hidden="true" className="flex size-10 flex-none items-center justify-center rounded-xl bg-neon text-bg">
                <WhatsAppIcon className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2 text-[0.7rem] font-semibold uppercase tracking-wider">
                  <span className="text-white">SPORT ROLLER PUB</span>
                  <span className="font-normal normal-case tracking-normal text-muted">maintenant</span>
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-white/90">{m.texte}</span>
                <span className="sr-only"> — répondre sur WhatsApp au {entreprise.whatsapp.display}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
