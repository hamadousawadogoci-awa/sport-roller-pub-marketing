"use client";
// Choix d'un créneau de cours en groupe (boutons radio accessibles). Les places viennent du serveur ;
// le contrôle réel des places est refait côté serveur, dans une transaction, à l'envoi.
import SeatsLeft from "./SeatsLeft";

export type PublicSession = {
  id: string;
  startsAt: string;
  endsAt: string;
  zoneSlug: string | null;
  zoneName: string | null;
  location: string | null;
  levelName: string | null;
  capacity: number;
  seatsLeft: number;
};

const TZ = "Africa/Abidjan";
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

export function sessionLabel(s: PublicSession): string {
  return `${dayFmt.format(new Date(s.startsAt))}, ${timeFmt.format(new Date(s.startsAt))} – ${timeFmt.format(new Date(s.endsAt))}`;
}

export default function SlotPicker({
  sessions,
  value,
  onChange,
  error,
}: {
  sessions: readonly PublicSession[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
}) {
  return (
    <fieldset aria-describedby={error ? "session-err" : undefined}>
      <legend className="text-sm font-semibold">Créneau</legend>
      <ul className="mt-2 space-y-2">
        {sessions.map((s) => {
          const full = s.seatsLeft <= 0;
          const checked = value === s.id;
          return (
            <li key={s.id}>
              <label
                className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 ${
                  checked ? "border-neon bg-neon/10" : "border-white/15 bg-bg"
                } ${full ? "cursor-not-allowed opacity-50" : ""}`}
              >
                <input
                  type="radio"
                  name="session"
                  value={s.id}
                  checked={checked}
                  disabled={full}
                  onChange={() => onChange(s.id)}
                  className="mt-1 accent-[#39FF14]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold capitalize">{sessionLabel(s)}</span>
                  <span className="block text-sm text-muted">
                    {[s.location, s.zoneName, s.levelName].filter(Boolean).join(" · ")}
                  </span>
                  <SeatsLeft seatsLeft={s.seatsLeft} capacity={s.capacity} />
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p id="session-err" role="alert" className="mt-1 text-sm text-red-400">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
