// « Contactez-nous » : contenu affiché sur la roue. Coordonnées lues dans src/content/contact.ts.
import Link from "next/link";
import Button from "@/components/ui/Button";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/ContactIcons";
import { emailSubjectHref, phoneHref, whatsappHref } from "@/content/contact";

const button =
  "w-full bg-bg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon sm:w-52 min-h-14!";
const link =
  "inline-flex min-h-12 items-center underline underline-offset-4 hover:text-neon focus-visible:outline-2 focus-visible:outline-neon";

export default function ContactPanel() {
  return (
    <div className="wi-contact">
      <h2 id="titre-contact" className="wi-title font-display uppercase">
        <span>Contactez-nous</span>
      </h2>
      <div className="wi-body">
        <p className="max-w-xl text-base text-text sm:text-lg">
          Flyers, street marketing ou cours de roller&nbsp;? Parlez-nous de votre projet&nbsp;: nous intervenons dans tous les
          quartiers d&apos;Abidjan et partout en Côte d&apos;Ivoire.
        </p>
        <ul className="flex w-full flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-4">
          <li className="w-full sm:w-auto">
            <Button href={phoneHref} variant="outline" size="lg" className={button} aria-label="Appeler SPORT ROLLER PUB MARKETING">
              <PhoneIcon className="size-6" />
              Appeler
            </Button>
          </li>
          <li className="w-full sm:w-auto">
            <Button
              href={whatsappHref("Bonjour, je souhaite un devis pour une campagne de visibilité à Abidjan.")}
              target="_blank"
              rel="noopener noreferrer"
              variant="outline"
              size="lg"
              className={button}
              aria-label="Écrire sur WhatsApp"
            >
              <WhatsAppIcon className="size-6" />
              WhatsApp
            </Button>
          </li>
          <li className="w-full sm:w-auto">
            <Button href={emailSubjectHref("Demande de devis")} variant="outline" size="lg" className={button} aria-label="Envoyer un email">
              <MailIcon className="size-6" />
              Email
            </Button>
          </li>
        </ul>
        <p className="flex flex-wrap justify-center gap-x-6 text-sm text-muted max-sm:px-14">
          <Link href="/contact" className={link}>
            Formulaire de contact
          </Link>
          <Link href="/pub/devis" className={link}>
            Demander un devis
          </Link>
        </p>
      </div>
    </div>
  );
}
