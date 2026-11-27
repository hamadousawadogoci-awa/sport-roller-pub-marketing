// Réservation de cours — vitrine : demande pré-remplie sur WhatsApp (le calendrier et les places : étape 6).
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import PageHero from "@/components/layout/PageHero";
import ReservationForm from "@/components/forms/ReservationForm";
import { communes } from "@/content/communes";
import { getUpcomingGroupSessions } from "@/server/bookings-read";
import { getPublicCourses } from "@/server/public-content";

// Les places restantes changent : page rendue à la demande.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Réserver un cours de roller à Abidjan",
  description:
    "Réservez un cours de roller à domicile, individuel ou en groupe à Abidjan : choisissez votre formule et votre commune, nous confirmons le créneau avec vous.",
  alternates: { canonical: "/roller/reservation" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ formule?: string }> }) {
  const { formule } = await searchParams;
  // Base injoignable : le formulaire s'affiche quand même, sans créneaux.
  const [cours, sessions] = await Promise.all([
    getPublicCourses(),
    getUpcomingGroupSessions().catch((e) => {
      console.error("[réservation] créneaux illisibles :", e instanceof Error ? e.message : e);
      return [];
    }),
  ]);
  const formules = cours.map((c) => ({ value: c.slug, label: c.nom }));
  const defaultKind = formules.some((f) => f.value === formule) ? formule : "";

  return (
    <main>
      <PageHero
        eyebrow="Réservation"
        title="Réservez votre cours"
        lead="Choisissez votre formule et votre commune : les cours en groupe affichent les places restantes en direct ; pour les autres formules, nous confirmons ensemble le créneau et le lieu."
        actions={[]}
      />
      <Container as="section" className="py-12">
        <div className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-surface p-5 sm:p-8">
          <ReservationForm formules={formules} zones={communes.map((c) => ({ value: c.slug, label: c.name }))} sessions={sessions} defaultKind={defaultKind} />
        </div>
      </Container>
    </main>
  );
}
