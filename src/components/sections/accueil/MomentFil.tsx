// Fil de messages de la séquence « moment » (style conversation) : les 8 phrases validées, une bulle chacune, qui défilent
// lentement en boucle au centre. Chaque bulle est cliquable (WhatsApp, message pré-rempli) et propose trois actions :
// appeler, WhatsApp, e-mail. Coordonnées : src/content/contact.ts (source unique). Texte réel dans le HTML (Google, lecteurs
// d'écran). Version fixe (mouvement réduit, sans JS, écran bas) : bulles empilées, sans défilement, toujours cliquables.
import { PhoneIcon, MailIcon, WhatsAppIcon } from "@/components/ui/ContactIcons";
import { emailSubjectHref, entreprise, phoneHref, whatsappHref } from "@/content/contact";
import { MOMENT_MESSAGES } from "@/content/moment-textes";

const base =
  "flex size-11 items-center justify-center rounded-full border border-neon/40 bg-bg/70 text-neon transition-colors hover:bg-neon hover:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon";
const action = `relative z-10 ${base}`;

function Bulle({ texte, sujet }: { texte: string; sujet: string }) {
  return (
    <li className="relative max-w-[92%] rounded-2xl rounded-tl-sm border border-neon/25 bg-[#0b2a16]/95 px-4 py-3 text-left shadow-lg">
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
    </li>
  );
}

export default function MomentFil() {
  return (
    <div
      data-thread=""
      className="moment-thread pointer-events-none absolute inset-x-0 top-1/2 z-[305] mx-auto h-[46svh] w-[min(88vw,26rem)] -translate-y-1/2 overflow-hidden calm:static calm:h-auto calm:translate-y-0 calm:overflow-visible short:static short:h-auto short:translate-y-0 short:overflow-visible"
    >
      <div className="moment-thread-track flex flex-col">
        {[0, 1].map((copy) => (
          <div
            key={copy}
            // La copie sert au bouclage seulement : masquée aux lecteurs d'écran, hors tabulation et hors clic
            {...(copy === 1 ? { "data-loop-copy": "", "aria-hidden": true, inert: true } : {})}
            className="flex flex-none flex-col"
          >
            <ul className="pointer-events-auto flex list-none flex-col gap-3 py-3 calm:items-center short:items-center">
              {MOMENT_MESSAGES.map((m) => (
                <Bulle key={m.texte} texte={m.texte} sujet={m.sujet} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
