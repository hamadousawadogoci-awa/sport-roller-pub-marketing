// Mise en page racine : langue, polices, métadonnées. L'en-tête et le pied de page
// sont dans les layouts de groupes ((site), (auth)…) pour ne pas apparaître dans /admin.
import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import { siteUrl } from "@/lib/site-url";
import Ambiance from "@/components/layout/ambiance/Ambiance";
import "../styles/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bebas = Bebas_Neue({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-bebas",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "SPORT ROLLER PUB MARKETING — Publicité terrain & roller à Abidjan",
    template: "%s | SPORT ROLLER PUB MARKETING",
  },
  description:
    "Street marketing, distribution de flyers, activation de marque, cours de roller et boutique d'équipements à Abidjan. Réservez, demandez un devis et payez en ligne.",
  openGraph: {
    type: "website",
    locale: "fr_CI",
    siteName: "SPORT ROLLER PUB MARKETING",
  },
};

export const viewport: Viewport = {
  themeColor: "#050505",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${bebas.variable}`}>
      <body>
        <Ambiance />
        {children}
      </body>
    </html>
  );
}
