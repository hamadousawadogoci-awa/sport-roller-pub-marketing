"use client";
// Formulaire de contact : validation Zod dans le navigateur, puis ouverture de WhatsApp avec le message pré-rempli.
// (L'enregistrement en base et l'email arrivent aux étapes 4 et 9 ; rien n'est faussement « envoyé » d'ici là.)
import { useState } from "react";
import Button from "@/components/ui/Button";
import { whatsappHref, emailHref } from "@/content/contact";
import { contactSchema, contactSubjects } from "@/lib/validation";

type Errors = Partial<Record<"name" | "phone" | "email" | "subject" | "message", string>>;

const field =
  "mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-surface px-4 py-2 text-text placeholder:text-muted focus:border-neon";

export default function ContactForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const parsed = contactSchema.safeParse(raw);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        next[key] ??= issue.message;
      }
      setErrors(next);
      setDone(false);
      return;
    }
    setErrors({});
    const d = parsed.data;
    const text = [
      `Bonjour, je suis ${d.name} (${d.phone}).`,
      `Sujet : ${d.subject}.`,
      d.message,
      d.email ? `Email : ${d.email}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    window.open(whatsappHref(text), "_blank", "noopener,noreferrer");
    setDone(true);
  }

  const err = (k: keyof Errors) =>
    errors[k] ? (
      <p id={`${k}-err`} role="alert" className="mt-1 text-sm text-red-400">
        {errors[k]}
      </p>
    ) : null;
  const aria = (k: keyof Errors) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `${k}-err` : undefined });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div>
        <label htmlFor="name" className="text-sm font-semibold">Nom</label>
        <input id="name" name="name" autoComplete="name" className={field} {...aria("name")} />
        {err("name")}
      </div>
      <div>
        <label htmlFor="phone" className="text-sm font-semibold">Téléphone</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07 00 00 00 00" className={field} {...aria("phone")} />
        {err("phone")}
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-semibold">Email <span className="font-normal text-muted">(facultatif)</span></label>
        <input id="email" name="email" type="email" autoComplete="email" className={field} {...aria("email")} />
        {err("email")}
      </div>
      <div>
        <label htmlFor="subject" className="text-sm font-semibold">Sujet</label>
        <select id="subject" name="subject" defaultValue="" className={field} {...aria("subject")}>
          <option value="" disabled>Choisir…</option>
          {contactSubjects.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        {err("subject")}
      </div>
      <div>
        <label htmlFor="message" className="text-sm font-semibold">Votre message</label>
        <textarea id="message" name="message" rows={5} className={field} {...aria("message")} />
        {err("message")}
      </div>
      <Button type="submit" size="lg" className="w-full sm:w-auto">Envoyer sur WhatsApp</Button>
      <p className="text-sm text-muted" aria-live="polite">
        {done
          ? "WhatsApp s'est ouvert avec votre message : appuyez sur « envoyer » pour nous le transmettre."
          : "Votre message s'ouvre dans WhatsApp, notre canal le plus rapide. Vous préférez l'email ?"}{" "}
        {!done && (
          <a href={emailHref} className="text-neon underline underline-offset-4">Écrivez-nous</a>
        )}
      </p>
    </form>
  );
}
