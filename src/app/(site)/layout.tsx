// Mise en page des pages publiques : en-tête + contenu + pied de page
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import JsonLd from "@/components/layout/JsonLd";
import SkipLink from "@/components/layout/SkipLink";
import SmoothScroll from "@/components/layout/SmoothScroll";
import { localBusinessJsonLd } from "@/content/contact";
import { siteUrl } from "@/lib/site-url";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd data={localBusinessJsonLd(siteUrl)} />
      <SmoothScroll />
      <SkipLink />
      <Header />
      <div id="contenu">
        {children}
      </div>
      <Footer />
    </>
  );
}
