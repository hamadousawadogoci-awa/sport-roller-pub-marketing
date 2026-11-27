// Inscription client (étape 4)
import type { Metadata } from "next";
import AuthForm from "@/components/forms/AuthForm";

export const metadata: Metadata = {
  title: "Créer un compte",
  robots: { index: false },
};

export default function Page() {
  return (
    <main>
      <h1 className="font-display text-4xl tracking-wide">Créer un compte</h1>
      <p className="mt-2 text-muted">Pour suivre vos devis, réserver vos cours et commander en ligne.</p>
      <div className="mt-8">
        <AuthForm mode="signup" />
      </div>
    </main>
  );
}
