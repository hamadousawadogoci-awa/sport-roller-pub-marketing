// 404 des adresses inconnues : hors du groupe (site), l'en-tête et le pied de page sont ajoutés ici.
import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import SkipLink from "@/components/layout/SkipLink";
import NotFoundMessage from "@/components/sections/NotFoundMessage";

export const metadata: Metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <>
      <SkipLink />
      <Header />
      <div id="contenu">
        <NotFoundMessage />
      </div>
      <Footer />
    </>
  );
}
