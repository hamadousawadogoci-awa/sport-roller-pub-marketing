// robots.txt : tout le site public est explorable, sauf les espaces privés et techniques.
import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/compte", "/paiement", "/panier", "/api"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
