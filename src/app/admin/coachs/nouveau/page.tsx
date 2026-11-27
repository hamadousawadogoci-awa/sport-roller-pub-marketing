// Admin — Nouveau coach.
import { BackLink, PageTitle } from "@/components/admin/AdminUi";
import CoachForm from "@/components/admin/CoachForm";
import { requireAdmin } from "@/lib/auth";

export default async function Page() {
  await requireAdmin();
  return (
    <main className="max-w-2xl">
      <BackLink href="/admin/coachs">Coachs</BackLink>
      <PageTitle title="Ajouter un coach" />
      <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <CoachForm />
      </div>
    </main>
  );
}
