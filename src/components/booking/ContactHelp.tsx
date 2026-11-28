// Bloc « Préférez-vous nous appeler ou écrire sur WhatsApp ? » du devis instantané (composant serveur ou client).
import Button from "@/components/ui/Button";
import { entreprise, phoneHref, whatsappHref } from "@/content/contact";

/** « Préférez-vous nous appeler ou écrire sur WhatsApp ? » — pour parler à quelqu'un. */
export default function ContactHelp({ reference }: { reference?: string }) {
  const text = reference ? `Bonjour, je vous écris au sujet de ma réservation ${reference}.` : "Bonjour, je souhaite un devis.";
  return (
    <div className="mt-8 rounded-2xl border border-white/10 bg-surface p-5 text-center">
      <p className="font-semibold text-text">Préférez-vous nous appeler ou écrire sur WhatsApp ?</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Button href={whatsappHref(text)} target="_blank" rel="noopener noreferrer" variant="outline">
          WhatsApp {entreprise.whatsapp.short}
        </Button>
        <Button href={phoneHref} variant="outline">
          Appeler {entreprise.phone.short}
        </Button>
      </div>
    </div>
  );
}
