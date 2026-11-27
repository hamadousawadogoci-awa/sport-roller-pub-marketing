// Connexion client (étape 4)
import type { Metadata } from "next";
import AuthForm from "@/components/forms/AuthForm";
import { safeNextPath } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const { suite } = await searchParams;
  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">Connexion</h1>
      <p className="mt-2 text-muted">Retrouvez vos devis, réservations et commandes.</p>
      <div className="mt-8">
        <AuthForm mode="signin" next={safeNextPath(suite)} />
      </div>
    </main>
  );
}
