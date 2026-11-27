"use client";
// Réservation de cours : enregistrée en base (places contrôlées côté serveur, en transaction).
// La validation ici sert au confort ; le serveur est la référence. Aucun prix n'est envoyé ni accepté.
import { useEffect, useRef, useState } from "react";
import BookingCalendar from "@/components/booking/BookingCalendar";
import { sessionLabel, type PublicSession } from "@/components/booking/SlotPicker";
import PayButton from "@/components/payment/PayButton";
import Button from "@/components/ui/Button";
import { whatsappHref } from "@/content/contact";
import type { CreateBookingResult } from "@/lib/bookings/types";
import { ageMinimumCours } from "@/content/cours";
import { bookingRequestSchema } from "@/lib/validation";
import { createBooking } from "@/server/bookings-actions";

type Option = { value: string; label: string };
type Errors = Record<string, string>;
type Done = Extract<CreateBookingResult, { ok: true }>;

const field =
  "mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-surface px-4 py-2 text-text placeholder:text-muted focus:border-neon aria-[invalid=true]:border-red-400";

export default function ReservationForm({
  formules,
  zones,
  sessions,
  defaultKind = "",
}: {
  formules: readonly Option[];
  zones: readonly Option[];
  sessions: readonly PublicSession[];
  defaultKind?: string;
}) {
  const [kind, setKind] = useState(defaultKind);
  const [sessionId, setSessionId] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const group = kind === "collectif";
  const chosen = group ? sessions.find((s) => s.id === sessionId) : undefined;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const raw = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, FormDataEntryValue>;
    const input = {
      ...raw,
      kind,
      sessionId: group ? sessionId : undefined,
      consentContact: raw.consentContact === "on",
      startedAt: startedAt.current,
    };
    const parsed = bookingRequestSchema.safeParse(input);
    if (!parsed.success) {
      const next: Errors = {};
      for (const i of parsed.error.issues) next[String(i.path[0] ?? "form")] ??= i.message;
      setErrors(next);
      setMessage("");
      return;
    }
    setErrors({});
    setMessage("");
    setPending(true);
    try {
      const res = await createBooking(input);
      if (res.ok) setDone(res);
      else {
        setErrors(res.errors ?? {});
        setMessage(res.message ?? "");
      }
    } catch {
      setMessage("L'enregistrement a échoué. Vérifiez votre connexion ou écrivez-nous sur WhatsApp.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    const hold = done.holdExpiresAt;
    return (
      <div role="status" className="space-y-4">
        <h2 className="font-display text-3xl tracking-wide">Demande enregistrée</h2>
        <p>
          Référence : <strong className="break-all">{done.reference}</strong>
        </p>
        <dl className="space-y-1 text-sm">
          {done.summary.lines.map((l) => (
            <div key={l.label} className="flex flex-wrap gap-x-2">
              <dt className="text-muted">{l.label} :</dt>
              <dd>{l.value}</dd>
            </div>
          ))}
        </dl>
        {hold && done.onlinePayment ? (
          <>
            <p className="text-sm text-muted">
              Votre place est bloquée pour vous le temps du paiement. Elle est confirmée dès que le paiement est validé.
            </p>
            <PayButton kind="booking" reference={done.reference} token={done.payToken} />
          </>
        ) : (
          <p className="text-sm text-muted">
            {hold
              ? "Votre place est réservée pour vous. Nous vous contactons pour confirmer l'inscription et le règlement."
              : "Nous vous contactons pour confirmer le créneau et le lieu."}
          </p>
        )}
        <Button href={done.summary.whatsappHref} target="_blank" rel="noopener noreferrer" variant={hold && done.onlinePayment ? "outline" : "primary"}>
          Envoyer aussi par WhatsApp
        </Button>
      </div>
    );
  }

  const err = (k: string) =>
    errors[k] ? (
      <p id={`${k}-err`} role="alert" className="mt-1 text-sm text-red-400">
        {errors[k]}
      </p>
    ) : null;
  const aria = (k: string) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `${k}-err` : undefined,
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {message ? (
        <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 p-3 text-sm text-red-300">
          {message}{" "}
          <a className="underline" href={whatsappHref("Bonjour, je souhaite réserver un cours de roller.")} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </p>
      ) : null}
      <div>
        <label htmlFor="kind" className="text-sm font-semibold">Formule</label>
        <select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={field} {...aria("kind")}>
          <option value="" disabled>Choisir…</option>
          {formules.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
        {err("kind")}
      </div>

      {group ? (
        <BookingCalendar sessions={sessions} value={sessionId} onChange={setSessionId} error={errors.sessionId} />
      ) : kind ? (
        <>
          <div>
            <label htmlFor="zoneSlug" className="text-sm font-semibold">Commune</label>
            <select id="zoneSlug" name="zoneSlug" defaultValue="" className={field} {...aria("zoneSlug")}>
              <option value="" disabled>Choisir…</option>
              {zones.map((z) => (
                <option key={z.value} value={z.value}>{z.label}</option>
              ))}
            </select>
            {err("zoneSlug")}
          </div>
          <div>
            <label htmlFor="address" className="text-sm font-semibold">
              Adresse{" "}
              <span className="font-normal text-muted">{kind === "domicile" ? "(obligatoire à domicile)" : "(facultatif)"}</span>
            </label>
            <input id="address" name="address" autoComplete="street-address" className={field} {...aria("address")} />
            {err("address")}
          </div>
          <div>
            <label htmlFor="preferredDate" className="text-sm font-semibold">Date souhaitée <span className="font-normal text-muted">(facultatif)</span></label>
            <input id="preferredDate" name="preferredDate" type="date" className={field} {...aria("preferredDate")} />
            {err("preferredDate")}
          </div>
          <div>
            <label htmlFor="notes" className="text-sm font-semibold">Vos disponibilités <span className="font-normal text-muted">(facultatif)</span></label>
            <input id="notes" name="notes" placeholder="Ex. samedi matin" className={field} {...aria("notes")} />
            {err("notes")}
          </div>
        </>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="participantName" className="text-sm font-semibold">Nom de l&apos;élève</label>
          <input id="participantName" name="participantName" className={field} {...aria("participantName")} />
          {err("participantName")}
        </div>
        <div>
          <label htmlFor="participantAge" className="text-sm font-semibold">Âge <span className="font-normal text-muted">({ageMinimumCours} ans minimum)</span></label>
          <input id="participantAge" name="participantAge" type="number" inputMode="numeric" min={ageMinimumCours} className={field} {...aria("participantAge")} />
          {err("participantAge")}
        </div>
        <div>
          <label htmlFor="contactName" className="text-sm font-semibold">Votre nom</label>
          <input id="contactName" name="contactName" autoComplete="name" className={field} {...aria("contactName")} />
          {err("contactName")}
        </div>
        <div>
          <label htmlFor="contactPhone" className="text-sm font-semibold">Téléphone</label>
          <input id="contactPhone" name="contactPhone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07 00 00 00 00" className={field} {...aria("contactPhone")} />
          {err("contactPhone")}
        </div>
      </div>
      <div>
        <label htmlFor="contactEmail" className="text-sm font-semibold">Email</label>
        <input id="contactEmail" name="contactEmail" type="email" autoComplete="email" className={field} {...aria("contactEmail")} />
        {err("contactEmail")}
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
      <div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consentContact" className="mt-1 size-5 accent-[#39FF14]" {...aria("consentContact")} />
          <span>J&apos;accepte d&apos;être recontacté(e) au sujet de cette réservation.</span>
        </label>
        {err("consentContact")}
      </div>
      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Envoi…" : "Réserver"}
      </Button>
      {chosen ? (
        <p className="text-sm text-muted" aria-live="polite">
          Créneau choisi : {sessionLabel(chosen)}
        </p>
      ) : null}
    </form>
  );
}
