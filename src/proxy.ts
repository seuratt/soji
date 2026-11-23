import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);
// In the app the URL decides the language (QA B-11): a NEXT_LOCALE cookie or the browser language must not move /app to /pt/app.
// People change the app language in Settings, which navigates to the new prefix.
const appIntl = createMiddleware({ ...routing, localeDetection: false });

/**
 * next-intl routing. For /app pages it also passes the requested path to the page as the `x-app-path` request header, so the signed-in
 * layout can send people to /login?next=<that path> and bring them back after signing in (QA B-08).
 */
export default async function proxy(req: NextRequest) {
  const p = req.nextUrl.pathname;
  // Canonicalize incoming legacy URLs before next-intl rewrites the English route internally.
  if (p === "/en" || p.startsWith("/en/")) {
    const canonical = req.nextUrl.clone();
    canonical.pathname = p.slice(3) || "/";
    return NextResponse.redirect(canonical, 308);
  }
  if (p === "/auth/callback") return NextResponse.next();
  const appPath = /^\/(?:(?:pt|es)\/)?app(?:\/|$)/.test(p);
  const externalSupportPath = /^\/(?:(?:pt|es)\/)?ajuda-soji-app(?:\/|$)/.test(p);
  const academyPath = /^\/(?:(?:pt|es)\/)?academy(?:\/|$)/.test(p);
  const refreshed = new NextResponse();
  // Cheap env pre-check first: the proxy runs on every page request, and the Supabase/Prisma modules are only loaded when the
  // local Supabase Auth pilot is on (never in production, where usingAppPostgres() is always false).
  const authPilot = process.env.APP_SUPABASE_AUTH === "1" && process.env.APP_DB === "supabase" && process.env.NODE_ENV !== "production";
  if (authPilot && (appPath || academyPath) && req.cookies.getAll().some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name)) &&
      (await import("@/lib/app/supabase-auth")).usingSupabaseAuth()) {
    const { supabaseWithCookies } = await import("@/lib/supabase/server");
    const client = supabaseWithCookies({
      getAll: () => req.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value, options } of list) {
          req.cookies.set(name, value);
          refreshed.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers ?? {})) refreshed.headers.set(name, value);
      },
    });
    // Only refresh here. The account guard independently asks Auth to validate the cookie token.
    await client.auth.getSession();
  }
  let res;
  if (appPath) {
    const headers = new Headers(req.headers);
    headers.set("x-app-path", (p + req.nextUrl.search).slice(0, 300));
    res = appIntl(new NextRequest(req, { headers }));
  } else {
    res = externalSupportPath ? appIntl(req) : intl(req);
  }
  for (const cookie of refreshed.cookies.getAll()) res.cookies.set(cookie);
  for (const name of ["Cache-Control", "Expires", "Pragma"]) {
    const value = refreshed.headers.get(name);
    if (value) res.headers.set(name, value);
  }
  return res;
}

export const config = {
  matcher: ["/((?!api|admin|go/|og/|feed/|mcp(?:/|$)|_next|_vercel|.*\\..*).*)"],
};
