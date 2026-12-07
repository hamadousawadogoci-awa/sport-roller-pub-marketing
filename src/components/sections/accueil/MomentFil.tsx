// Messages de la séquence « moment » (bulle de messagerie, style WhatsApp) : les 8 phrases validées, au centre de la sphère,
// une seule bulle à la fois qui apparaît puis disparaît (cycle géré par moment-timeline). Chaque bulle est cliquable
// (WhatsApp, message pré-rempli) et garde trois boutons : appeler, WhatsApp, e-mail. Coordonnées : src/content/contact.ts
// (source unique). Seule la bulle capte le toucher : le défilement continue. Version fixe (mouvement réduit, sans JS,
// écran bas) : bulles empilées et cliquables. Phrases en vrai texte dans le HTML (Google, lecteurs d'écran).
import { PhoneIcon, MailIcon, WhatsAppIcon } from "@/components/ui/ContactIcons";
import { emailSubjectHref, entreprise, phoneHref, whatsappHref } from "@/content/contact";
import { MOMENT_MESSAGES } from "@/content/moment-textes";

const base =
  "flex size-11 items-center justify-center rounded-full border border-neon/40 bg-bg/70 text-neon transition-colors hover:bg-neon hover:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon";
const action = `relative z-10 ${base}`;

function Bulle({ texte, sujet }: { texte: string; sujet: string }) {
  return (
    <div className="pointer-events-auto relative rounded-2xl rounded-tl-sm border border-neon/25 bg-[#0b2a16]/95 px-4 py-3 text-left shadow-lg">
      <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-neon">{entreprise.nom}</p>
      <p className="mt-1 text-sm leading-snug text-white md:text-base">{texte}</p>
      <div className="mt-2 flex items-center gap-2">
        <a href={phoneHref} aria-label={`Appeler le ${entreprise.phone.short} — ${sujet}`} className={action}>
          <PhoneIcon className="size-5" />
        </a>
        {/* Lien étiré : toute la bulle ouvre WhatsApp avec un message pré-rempli */}
        <a
          href={whatsappHref(`Bonjour, je vous écris depuis votre site à propos de : ${sujet}.`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Écrire sur WhatsApp — ${sujet}`}
          className={`${base} after:absolute after:inset-0 after:rounded-2xl after:content-['']`}
        >
          <WhatsAppIcon className="size-5" />
        </a>
        <a href={emailSubjectHref(`Demande d'information : ${sujet}`)} aria-label={`Écrire un e-mail — ${sujet}`} className={action}>
          <MailIcon className="size-5" />
        </a>
      </div>
    </div>
  );
}

export default function MomentFil() {
  return (
    <div
      data-thread=""
      className="pointer-events-none absolute inset-x-0 top-1/2 z-[305] mx-auto w-[min(88vw,26rem)] -translate-y-1/2 calm:static calm:translate-y-0 short:static short:translate-y-0"
    >
      {/* Liste complète des phrases pour les lecteurs d'écran (une seule bulle est visible à la fois) */}
      <ul className="sr-only calm:hidden short:hidden">
        {MOMENT_MESSAGES.map((m) => (
          <li key={m.texte}>{m.texte}</li>
        ))}
      </ul>
      {/* Toutes les bulles dans la même case : la plus haute fixe la hauteur, une seule est visible */}
      <div className="grid calm:flex calm:flex-col calm:items-center calm:gap-3 short:flex short:flex-col short:items-center short:gap-3">
        {MOMENT_MESSAGES.map((m) => (
          <div
            key={m.texte}
            data-notif=""
            className="invisible col-start-1 row-start-1 opacity-0 calm:visible calm:w-full calm:opacity-100 short:visible short:w-full short:opacity-100"
          >
            <Bulle texte={m.texte} sujet={m.sujet} />
          </div>
        ))}
      </div>
    </div>
  );
}
