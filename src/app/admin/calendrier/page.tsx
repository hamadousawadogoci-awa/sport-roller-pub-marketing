// Admin — Calendrier : créneaux à venir / passés, et réservations à traiter (domicile, individuel, en attente).
import Link from "next/link";
import AdminForm from "@/components/admin/AdminForm";
import { chipOff, chipOn, Empty, PageTitle, Panel, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatPhoneCI } from "@/lib/format";
import { bookingStatusLabels } from "@/lib/bookings/status";
import { listBookingsAdmin, listSessionsAdmin } from "@/server/admin/schedule";
import { updateBookingAction } from "@/server/admin/schedule-actions";

const sessionStatus = { SCHEDULED: "Programmé", CANCELLED: "Annulé", COMPLETED: "Terminé" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const admin = await requireAdmin();
  const upcoming = (await searchParams).vue !== "passes";
  const [sessions, bookings] = await Promise.all([listSessionsAdmin(admin, { upcoming }), listBookingsAdmin(admin)]);

  return (
    <main>
      <PageTitle title="Calendrier" subtitle="Heures affichées à Abidjan." action={{ href: "/admin/calendrier/nouveau", label: "Nouveau créneau" }} />
      <nav aria-label="Période" className="mt-4 flex gap-2">
        <Link href="/admin/calendrier" aria-current={upcoming ? "page" : undefined} className={upcoming ? chipOn : chipOff}>À venir</Link>
        <Link href="/admin/calendrier?vue=passes" aria-current={!upcoming ? "page" : undefined} className={!upcoming ? chipOn : chipOff}>Passés</Link>
      </nav>

      {sessions.length === 0 ? (
        <Empty>Aucun créneau {upcoming ? "à venir" : "passé"}.</Empty>
      ) : (
        <ul className="mt-6 space-y-3">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/admin/calendrier/${s.id}`} className="block rounded-2xl border border-white/10 bg-surface p-4 hover:border-neon">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{s.courseType.name}</span>
                  <StatusPill label={sessionStatus[s.status]} tone={s.status === "SCHEDULED" ? "ok" : "muted"} />
                </div>
                <p className="mt-1 text-sm">{formatDateTime(s.startsAt)}</p>
                <p className="text-sm text-muted">
                  {s.bookedCount} / {s.capacity} places · {s.coach?.displayName ?? "Coach à assigner"}
                  {(s.zone || s.location) && ` · ${[s.zone?.name, s.location].filter(Boolean).join(" — ")}`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Panel title="Réservations à traiter" id="reservations">
        {bookings.length === 0 ? (
          <p className="text-muted">Aucune réservation à traiter.</p>
        ) : (
          <ul className="space-y-4">
            {bookings.map((b) => {
              const canAct = b.status === "PENDING_PAYMENT" || b.status === "CONFIRMED";
              return (
                <li key={b.reference} className="rounded-xl border border-white/10 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{b.reference}</span>
                    <StatusPill label={bookingStatusLabels[b.status]} tone={b.status === "CONFIRMED" ? "ok" : b.status === "PENDING_PAYMENT" ? "warn" : "muted"} />
                  </div>
                  <p className="mt-1 text-sm">
                    {b.courseType.name} · élève : {b.participantName}
                  </p>
                  <p className="text-sm text-muted">
                    {b.contactName} · {formatPhoneCI(b.contactPhone)}
                    {b.session ? ` · créneau du ${formatDateTime(b.session.startsAt)}` : b.preferredDate ? ` · souhaité le ${formatDateTime(b.preferredDate)}` : ""}
                    {b.address ? ` · ${b.address}` : ""}
                  </p>
                  {canAct && (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {b.status === "PENDING_PAYMENT" && !b.courseType.isGroup && (
                        <AdminForm action={updateBookingAction} submitLabel="Confirmer" compact className="space-y-0">
                          <input type="hidden" name="reference" value={b.reference} />
                          <input type="hidden" name="action" value="CONFIRM" />
                        </AdminForm>
                      )}
                      <AdminForm action={updateBookingAction} submitLabel="Annuler" variant="outline" compact confirmText="Annuler cette réservation ? La place sera rendue." className="space-y-0">
                        <input type="hidden" name="reference" value={b.reference} />
                        <input type="hidden" name="action" value="CANCEL" />
                      </AdminForm>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </main>
  );
}
