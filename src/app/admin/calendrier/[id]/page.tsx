// Admin — un créneau : modification, réservations, annulation (seulement sans réservation active).
import { notFound } from "next/navigation";
import AdminForm from "@/components/admin/AdminForm";
import { BackLink, Panel, StatusPill } from "@/components/admin/AdminUi";
import SessionForm from "@/components/admin/SessionForm";
import { requireAdmin } from "@/lib/auth";
import { bookingStatusLabels } from "@/lib/bookings/status";
import { formatDateTime, formatPhoneCI } from "@/lib/format";
import { getScheduleOptions, getSessionAdmin } from "@/server/admin/schedule";
import { setSessionStatusAction, updateBookingAction } from "@/server/admin/schedule-actions";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const session = await getSessionAdmin(admin, id);
  if (!session) notFound();
  const options = await getScheduleOptions(admin);
  const open = session.status === "SCHEDULED";

  return (
    <main className="max-w-3xl">
      <BackLink href="/admin/calendrier">Calendrier</BackLink>
      <h1 className="mt-2 font-display text-4xl tracking-wide">{session.courseType.name}</h1>
      <p className="mt-1 text-muted">
        {formatDateTime(session.startsAt)} · {session.bookedCount} / {session.capacity} places
      </p>

      {open ? (
        <Panel title="Modifier" id="modifier">
          <SessionForm options={options} session={session} />
        </Panel>
      ) : (
        <p className="mt-4"><StatusPill label={session.status === "CANCELLED" ? "Créneau annulé" : "Créneau terminé"} /></p>
      )}

      <Panel title={`Réservations (${session.bookings.length})`} id="reservations">
        {session.bookings.length === 0 ? (
          <p className="text-muted">Aucune réservation.</p>
        ) : (
          <ul className="space-y-3">
            {session.bookings.map((b) => (
              <li key={b.reference} className="rounded-xl border border-white/10 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{b.reference}</span>
                  <StatusPill label={bookingStatusLabels[b.status]} tone={b.status === "CONFIRMED" ? "ok" : b.status === "PENDING_PAYMENT" ? "warn" : "muted"} />
                </div>
                <p className="text-sm">{b.participantName} · {b.contactName} · {formatPhoneCI(b.contactPhone)}</p>
                {(b.status === "PENDING_PAYMENT" || b.status === "CONFIRMED") && (
                  <AdminForm action={updateBookingAction} submitLabel="Annuler la réservation" variant="outline" compact confirmText="Annuler cette réservation ? La place sera rendue." className="mt-2 space-y-0">
                    <input type="hidden" name="reference" value={b.reference} />
                    <input type="hidden" name="action" value="CANCEL" />
                  </AdminForm>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {open && (
        <Panel title="Clôturer" id="cloturer">
          <div className="flex flex-wrap gap-3">
            <AdminForm action={setSessionStatusAction} submitLabel="Marquer comme terminé" variant="outline" className="space-y-0">
              <input type="hidden" name="id" value={session.id} />
              <input type="hidden" name="status" value="COMPLETED" />
            </AdminForm>
            <AdminForm action={setSessionStatusAction} submitLabel="Annuler le créneau" variant="outline" confirmText="Annuler ce créneau ?" className="space-y-0">
              <input type="hidden" name="id" value={session.id} />
              <input type="hidden" name="status" value="CANCELLED" />
            </AdminForm>
          </div>
          <p className="mt-3 text-sm text-muted">Un créneau ne peut être annulé que sans réservation active : annulez d&apos;abord les réservations ci-dessus.</p>
        </Panel>
      )}
    </main>
  );
}
