"use client";
// Bouton de contact flottant (WhatsApp, appel, e-mail), présent sur toutes les pages publiques.
import { useEffect, useRef, useState } from "react";
import { emailHref, entreprise, phoneHref, whatsappHref } from "@/content/contact";

const item =
  "flex min-h-11 items-center gap-3 rounded-full border border-neon/40 bg-surface/95 py-2 pl-4 pr-5 text-sm text-text shadow-lg backdrop-blur-md transition-colors hover:border-neon hover:text-neon focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className} fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.23 8.23Zm4.52-6.17c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.16-.48-.29Z" />
    </svg>
  );
}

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
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-5 shrink-0 text-neon" {...stroke}>
              <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
            </svg>
            <span><span className="sr-only">Appeler : </span>{entreprise.phone.short}</span>
          </a>
        </li>
        <li>
          <a href={emailHref} className={item}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-5 shrink-0 text-neon" {...stroke}>
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-10 6L2 7" />
            </svg>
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
