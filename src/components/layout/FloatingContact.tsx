"use client";
// Bouton de contact flottant (WhatsApp, appel, e-mail), présent sur toutes les pages publiques.
import { useEffect, useRef, useState } from "react";
import { MailIcon, PhoneIcon, WhatsAppIcon } from "@/components/ui/ContactIcons";
import { emailHref, entreprise, phoneHref, whatsappHref } from "@/content/contact";

const item =
  "flex min-h-11 items-center gap-3 rounded-full border border-neon/40 bg-surface/95 py-2 pl-4 pr-5 text-sm text-text shadow-lg backdrop-blur-md transition-colors hover:border-neon hover:text-neon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export default function FloatingContact() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const anim = `transition-[opacity,transform] duration-200 calm:transition-none ${open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`;

  return (
    <div
      ref={root}
      className="ink-dark fixed right-4 z-30 flex flex-col items-end gap-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)] md:bottom-6"
    >
      <ul id="contact-rapide" aria-label="Moyens de contact" inert={!open} className={`flex flex-col items-end gap-2 ${anim}`}>
        <li>
          <a
            href={whatsappHref("Bonjour SPORT ROLLER PUB MARKETING, je souhaite des informations")}
            target="_blank"
            rel="noopener noreferrer"
            className={item}
          >
            <WhatsAppIcon className="size-5 shrink-0 text-neon" />
            <span><span className="sr-only">WhatsApp : </span>{entreprise.whatsapp.short}</span>
          </a>
        </li>
        <li>
          <a href={phoneHref} className={item}>
            <PhoneIcon className="size-5 shrink-0 text-neon" />
            <span><span className="sr-only">Appeler : </span>{entreprise.phone.short}</span>
          </a>
        </li>
        <li>
          <a href={emailHref} className={item}>
            <MailIcon className="size-5 shrink-0 text-neon" />
            <span><span className="sr-only">E-mail : </span>{entreprise.email}</span>
          </a>
        </li>
      </ul>
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls="contact-rapide"
        aria-label="Nous contacter"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-14 items-center justify-center rounded-full bg-neon text-on-neon shadow-[0_0_24px_var(--color-neon)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon calm:transition-none"
      >
        {open ? (
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-6" {...stroke}>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        ) : (
          <WhatsAppIcon className="size-7" />
        )}
      </button>
    </div>
  );
}
