// URL publique du site (NEXT_PUBLIC_SITE_URL), sans barre finale. Variable absente ou vide → adresse locale.
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
