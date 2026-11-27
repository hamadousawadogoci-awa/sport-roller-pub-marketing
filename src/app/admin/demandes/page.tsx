// Admin — Demandes de contact enregistrées en base.
import AdminForm from "@/components/admin/AdminForm";
import { Empty, PageTitle, StatusPill } from "@/components/admin/AdminUi";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, formatPhoneCI } from "@/lib/format";
import { listContactRequests } from "@/server/admin/content";
import { markContactHandledAction } from "@/server/admin/content-actions";

export default async function Page() {
  const admin = await requireAdmin();
  const requests = await listContactRequests(admin);
  return (
    <main>
      <PageTitle title="Demandes de contact" subtitle="Les 100 plus récentes, à traiter en premier." />
      {requests.length === 0 ? (
        <Empty>Aucune demande enregistrée. Le formulaire de contact du site ouvre aujourd&apos;hui WhatsApp : les messages arrivent là-bas.</Empty>
      ) : (
        <ul className="mt-6 space-y-3">
          {requests.map((r) => (
            <li key={r.id} className="rounded-2xl border border-white/10 bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{r.subject}</span>
                <StatusPill label={r.status === "NEW" ? "Nouvelle" : "Traitée"} tone={r.status === "NEW" ? "warn" : "muted"} />
              </div>
              <p className="text-sm text-muted">
                {r.name} · {formatPhoneCI(r.phone)}
                {r.email ? ` · ${r.email}` : ""} · {formatDateTime(r.createdAt)}
              </p>
              <p className="mt-2 whitespace-pre-line break-words">{r.message}</p>
              {r.status === "NEW" && (
                <AdminForm action={markContactHandledAction} submitLabel="Marquer comme traitée" variant="outline" compact className="mt-3 space-y-0">
                  <input type="hidden" name="id" value={r.id} />
                </AdminForm>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
