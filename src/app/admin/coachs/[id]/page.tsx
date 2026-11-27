// Admin — Modifier un coach.
import { notFound } from "next/navigation";
import { BackLink, PageTitle } from "@/components/admin/AdminUi";
import CoachForm from "@/components/admin/CoachForm";
import { requireAdmin } from "@/lib/auth";
import { getCoachAdmin } from "@/server/admin/schedule";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const coach = await getCoachAdmin(admin, (await params).id);
  if (!coach) notFound();
  return (
    <main className="max-w-2xl">
      <BackLink href="/admin/coachs">Coachs</BackLink>
      <PageTitle title={coach.displayName} />
      <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
        <CoachForm coach={coach} />
      </div>
    </main>
  );
}
