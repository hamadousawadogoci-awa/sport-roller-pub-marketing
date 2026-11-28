import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

/** Photos des communes présentes au build : { slug: fichier } (cf. src/content/villes-images.ts). */
function communeImages(): Record<string, string> {
  const dir = join(process.cwd(), "public/images/villes");
  if (!existsSync(dir)) return {};
  const found: Record<string, string> = {};
  for (const file of readdirSync(dir)) {
    const match = /^([a-z-]+)\.(jpe?g|png|webp|avif)$/i.exec(file);
    if (match?.[1]) found[match[1].toLowerCase()] = file;
  }
  return found;
}

const nextConfig: NextConfig = {
  env: { COMMUNE_IMAGES: JSON.stringify(communeImages()) },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      // Suivi de devis par lien secret : jamais de référent (le jeton est dans l'URL), jamais indexé.
      // (Pas de mise en cache : la page est dynamique, Next envoie lui-même Cache-Control no-store.)
      {
        source: "/pub/devis/suivi/:jeton*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Fusion « animation commerciale » → « activation de marque et animation commerciale » (301)
      { source: "/pub/services/animation-commerciale", destination: "/pub/services/activation-marque", statusCode: 301 },
    ];
  },
};

export default nextConfig;
