// Mes réservations : cours réservés par le client connecté.
import type { Metadata } from "next";
import Button from "@/components/ui/Button";
import { requireProfile } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { attachGuestBookingsToProfile, listProfileBookings } from "@/server/bookings-read";

export const metadata: Metadata = { title: "Mes réservations", robots: { index: false } };

export default async function Page() {
  const profile = await requireProfile("/compte/reservations");
  // Rattache les réservations faites sans compte avec le même email confirmé ; jamais par téléphone.
  await attachGuestBookingsToProfile(profile);
  const bookings = await listProfileBookings(profile);

  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">Mes réservations</h1>
      {bookings.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
          <p>Vous n&apos;avez pas encore réservé de cours.</p>
          <Button href="/roller/reservation" className="mt-4">
            Réserver un cours
          </Button>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {bookings.map((b) => (
            <li key={b.reference} className="rounded-2xl border border-white/10 bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="break-all font-semibold">{b.reference}</p>
                <span className="rounded-full border border-white/20 px-3 py-1 text-sm font-semibold">{b.statusLabel}</span>
              </div>
              <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                <Row label="Formule" value={b.courseName} />
                <Row label="Élève" value={`${b.participantName}${b.participantAge ? `, ${b.participantAge} ans` : ""}`} />
                {b.session ? (
                  <Row label="Créneau" value={formatDateTime(b.session.startsAt)} />
                ) : b.preferredDate ? (
                  <Row label="Date souhaitée" value={formatDate(b.preferredDate)} />
                ) : null}
                {b.session?.location || b.session?.zoneName || b.zoneName ? (
                  <Row label="Lieu" value={[b.session?.location, b.session?.zoneName ?? b.zoneName].filter(Boolean).join(" · ")} />
                ) : null}
                {b.address ? <Row label="Adresse" value={b.address} /> : null}
                <Row label="Demandée le" value={formatDate(b.createdAt)} />
              </dl>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
