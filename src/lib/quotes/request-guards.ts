// Garde-fous des demandes de devis (module pur, testé dans tests/quotes/request-guards.test.ts).

type HeaderReader = Pick<Headers, "get">;

function firstValue(value: string | null | undefined): string | undefined {
  const first = value?.split(",")[0]?.trim();
  return first || undefined;
}

/**
 * IP du client pour la limite anti-abus, dans cet ordre :
 * 1. `x-vercel-forwarded-for` : posé par Vercel, qui écrase toute valeur envoyée par le navigateur ;
 * 2. `x-real-ip` : également réécrit par Vercel (et par la plupart des proxys inverses) ;
 * 3. première valeur de `x-forwarded-for` : en dernier recours, car un client peut y ajouter de fausses adresses.
 * Hors de Vercel (ou sans proxy qui réécrit ces en-têtes), TOUS ces en-têtes sont falsifiables :
 * la limite par IP n'est alors qu'un frein, d'où les limites complémentaires par téléphone et par email.
 */
export function clientIpFromHeaders(headers: HeaderReader): string | null {
  const ip =
    firstValue(headers.get("x-vercel-forwarded-for")) ??
    firstValue(headers.get("x-real-ip")) ??
    firstValue(headers.get("x-forwarded-for"));
  return ip ? ip.slice(0, 64) : null;
}

/**
 * Vrai si le sel des empreintes d'IP manque alors que le site tourne en production.
 * En production, les demandes de devis sont alors refusées (sinon la limite par IP serait désactivée sans bruit).
 * En développement : simple avertissement (comportement d'origine).
 */
export function isIpSaltMissingInProduction(env: { NODE_ENV?: string; QUOTE_IP_SALT?: string }): boolean {
  return env.NODE_ENV === "production" && !env.QUOTE_IP_SALT?.trim();
}
