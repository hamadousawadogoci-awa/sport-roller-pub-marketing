// Mise en page des pages connexion / inscription : logo seul, formulaire centré
import Logo from "@/components/layout/Logo";
import SkipLink from "@/components/layout/SkipLink";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10">
      <SkipLink />
      <Logo preload />
      <div id="contenu" className="mt-10 w-full max-w-md">{children}</div>
    </div>
  );
}
