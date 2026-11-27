"use client";
// Calendrier des cours en groupe : filtre par zone (lieu de regroupement) puis liste de créneaux.
import { useMemo, useState } from "react";
import SlotPicker, { type PublicSession } from "./SlotPicker";

export default function BookingCalendar({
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
  const [zone, setZone] = useState("");
  const zones = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sessions) if (s.zoneSlug && s.zoneName) map.set(s.zoneSlug, s.zoneName);
    return [...map.entries()];
  }, [sessions]);
  const shown = zone ? sessions.filter((s) => s.zoneSlug === zone) : sessions;

  if (sessions.length === 0) {
    return (
      <p className="rounded-xl border border-white/15 bg-bg p-4 text-sm text-muted">
        Aucun créneau en groupe n&apos;est publié pour le moment. Écrivez-nous sur WhatsApp : nous vous indiquons le prochain départ.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {zones.length > 1 ? (
        <div>
          <label htmlFor="zone-filter" className="text-sm font-semibold">Lieu de regroupement</label>
          <select
            id="zone-filter"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-bg px-4 py-2 text-text focus:border-neon"
          >
            <option value="">Tous les lieux</option>
            {zones.map(([slug, name]) => (
              <option key={slug} value={slug}>{name}</option>
            ))}
          </select>
        </div>
      ) : null}
      <SlotPicker sessions={shown} value={value} onChange={onChange} error={error} />
    </div>
  );
}
