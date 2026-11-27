import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
