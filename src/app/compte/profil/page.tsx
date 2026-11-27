// Mon profil : informations personnelles du client connecté.
import type { Metadata } from "next";
import ProfileForm from "@/components/forms/ProfileForm";
import { requireProfile } from "@/lib/auth";
import { formatPhoneCI } from "@/lib/format";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Mon profil", robots: { index: false } };

export default async function Page() {
  const profile = await requireProfile("/compte/profil");
  const [zones, current] = await Promise.all([
    db.zone.findMany({ where: { isServed: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
    profile.zoneId ? db.zone.findUnique({ where: { id: profile.zoneId }, select: { slug: true } }) : null,
  ]);

  return (
    <main className="max-w-xl">
      <h1 className="font-display text-4xl tracking-wide">Mon profil</h1>
      <p className="mt-2 text-muted">Ces informations servent à pré-remplir vos demandes.</p>

      <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-4 sm:p-5">
        <ProfileForm
          defaults={{
            fullName: profile.fullName,
            phone: profile.phone ? formatPhoneCI(profile.phone) : "",
            zoneSlug: current?.slug ?? "",
            address: profile.address ?? "",
          }}
          zones={zones}
        />
      </div>

      <section aria-labelledby="securite" className="mt-6 rounded-2xl border border-white/10 bg-surface p-4 sm:p-5">
        <h2 id="securite" className="font-display text-2xl tracking-wide">Email et mot de passe</h2>
        <dl className="mt-3 text-sm">
          <dt className="text-muted">Email du compte</dt>
          <dd className="break-all">{profile.email}</dd>
        </dl>
        <p className="mt-3 text-sm text-muted">
          Le changement d&apos;email et de mot de passe sera disponible prochainement.
        </p>
      </section>
    </main>
  );
}
