// Mon compte — accueil de l'espace client (contenu complet à l'étape 9)
import Button from "@/components/ui/Button";
import { requireProfile } from "@/lib/auth";
import Link from "next/link";
import { formatDate, formatDateTime, formatPhoneCI } from "@/lib/format";
import { listRecentActivity } from "@/server/activity-read";

const roleLabel = { CLIENT: "Client", COACH: "Coach", ADMIN: "Administrateur" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ acces?: string }> }) {
  const profile = await requireProfile();
  const { acces } = await searchParams;
  const activity = await listRecentActivity(profile);
  const firstName = profile.fullName.split(" ")[0] || "";

  return (
    <main>
      {acces === "refuse" && (
        <p role="alert" className="mb-6 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-300">
          Cette page est réservée à l&apos;administration.
        </p>
      )}
      <h1 className="font-display text-4xl tracking-wide">Bonjour{firstName ? ` ${firstName}` : ""}</h1>

      <dl className="mt-6 grid gap-4 rounded-2xl border border-white/10 bg-surface p-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-muted">Email</dt>
          <dd className="break-all">{profile.email}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Téléphone</dt>
          <dd>{profile.phone ? formatPhoneCI(profile.phone) : "Non renseigné"}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Type de compte</dt>
          <dd>{roleLabel[profile.role]}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Membre depuis le</dt>
          <dd>{formatDate(profile.createdAt, { weekday: undefined })}</dd>
        </div>
      </dl>

      <section aria-labelledby="activite" className="mt-8">
        <h2 id="activite" className="font-display text-2xl tracking-wide">Activité récente</h2>
        {activity.length === 0 ? (
          <p className="mt-3 text-muted">Rien pour le moment : vos commandes, devis, réservations et paiements apparaîtront ici.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-surface">
            {activity.map((a) => (
              <li key={a.key}>
                <Link href={a.href} className="flex min-h-14 flex-col gap-1 px-4 py-3 hover:text-neon sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0">
                    <span className="text-sm text-muted">{a.kind}</span>{" "}
                    <span className="break-all font-semibold">{a.title}</span>
                    <span className="block text-sm text-muted">{a.detail}</span>
                  </span>
                  <span className="shrink-0 text-sm text-muted">{formatDateTime(a.date)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button href="/compte/devis">Mes devis</Button>
        <Button href="/pub/devis" variant="outline">
          Demander un devis
        </Button>
        <Button href="/roller/reservation" variant="outline">
          Réserver un cours
        </Button>
        {profile.role === "ADMIN" && (
          <Button href="/admin" variant="outline">
            Administration
          </Button>
        )}
      </div>
    </main>
  );
}
