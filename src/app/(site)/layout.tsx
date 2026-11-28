// Mise en page des pages publiques : en-tête + contenu + pied de page
import FloatingContact from "@/components/layout/FloatingContact";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import JsonLd from "@/components/layout/JsonLd";
import RevealDriver from "@/components/layout/RevealDriver";
import SkipLink from "@/components/layout/SkipLink";
import SmoothScroll from "@/components/layout/SmoothScroll";
import { localBusinessJsonLd } from "@/content/contact";
import { siteUrl } from "@/lib/site-url";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={localBusinessJsonLd(siteUrl)} />
      <SmoothScroll />
      <RevealDriver />
      <SkipLink />
      <Header />
      <div id="contenu">
        {children}
      </div>
      <Footer />
      <FloatingContact />
    </>
  );
}
