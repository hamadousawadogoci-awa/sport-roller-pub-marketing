// Proxy (ex-middleware) : rafraîchit la session Supabase et protège les espaces privés.
// Limité aux pages de compte pour ne pas ralentir le site public (pages statiques).
// Le rôle admin est vérifié en plus dans src/app/admin/layout.tsx (contrôle définitif côté serveur).
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Vérifie la signature du jeton (ne jamais se fier au cookie seul).
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  const isPrivate = pathname.startsWith("/compte") || pathname.startsWith("/admin");
  if (isPrivate && !isLoggedIn) {
    const to = request.nextUrl.clone();
    to.pathname = "/connexion";
    to.search = `?suite=${encodeURIComponent(pathname + search)}`;
    return copyCookies(response, NextResponse.redirect(to));
  }

  const isAuthPage = pathname === "/connexion" || pathname === "/inscription";
  if (isAuthPage && isLoggedIn) {
    const to = request.nextUrl.clone();
    to.pathname = "/compte";
    to.search = "";
    return copyCookies(response, NextResponse.redirect(to));
  }

  return response;
}

/** Garde les cookies de session rafraîchis lors d'une redirection. */
function copyCookies(from: NextResponse, to: NextResponse) {
  for (const cookie of from.cookies.getAll()) to.cookies.set(cookie);
  return to;
}

export const config = {
  matcher: ["/compte/:path*", "/admin/:path*", "/connexion", "/inscription"],
};
