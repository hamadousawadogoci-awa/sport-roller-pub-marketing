// Admin — Nouveau créneau de cours.
import { BackLink, PageTitle } from "@/components/admin/AdminUi";
import SessionForm from "@/components/admin/SessionForm";
import { requireAdmin } from "@/lib/auth";
import { getScheduleOptions } from "@/server/admin/schedule";

export default async function Page() {
  const admin = await requireAdmin();
  const options = await getScheduleOptions(admin);
  return (
    <main className="max-w-2xl">
      <BackLink href="/admin/calendrier">Calendrier</BackLink>
      <PageTitle title="Nouveau créneau" />
      <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <SessionForm options={options} />
      </div>
    </main>
  );
}
