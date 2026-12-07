import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { filterLimiter, isFilteredWorldList, tooManyFiltersPage } from "@/lib/crawl-limit";
import { VISITOR_COOKIE, filtersBusyPage, globalFilterLimiter, impossibleFilters, validVisitorToken, visitorCheckPage, visitorToken } from "@/lib/bot-gate";
import { edgeVerdict } from "@/lib/edge-guard";
import { BYPASS_COOKIE, maintenanceBypass, maintenancePage, maintenanceScope, readMaintenance, retryAfter } from "@/lib/app/maintenance";
import { SLOW_COOKIE, slowDelay } from "@/lib/app/dev-slow";
import { inviteCookieFromRequest, REFERRAL_COOKIE, REFERRAL_COOKIE_MAX_AGE } from "@/lib/app/gamification/invite-cookie";

const intl = createMiddleware(routing);
const HUB_CASE = /^(?:\/(?:pt|es|fr|de|it|hi))?\/(?:jobs\/worldwide\/visa-sponsorship|jobs\/tech-startups\/city|tools\/can-i-apply)\/[^/]+$/;
// In the app the URL decides the language (QA B-11): a NEXT_LOCALE cookie or the browser language must not move /app to /pt/app.
// People change the app language in Settings, which navigates to the new prefix.
const appIntl = createMiddleware({ ...routing, localeDetection: false });

/**
 * next-intl routing. For /app pages it also passes the requested path to the page as the `x-app-path` request header, so the signed-in
 * layout can send people to /login?next=<that path> and bring them back after signing in (QA B-08).
 */
export default async function proxy(req: NextRequest) {
  const p = req.nextUrl.pathname;
  // Requests that did not come through Cloudflare (2026-12-07, see lib/edge-guard.ts): 403 in hard mode, the visitor mark on
  // every page in soft mode. No database read.
  const edge = edgeVerdict(req.headers);
  if (edge === "block") {
    return new NextResponse("Forbidden", { status: 403, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" } });
  }
  if (edge === "soft" && req.method === "GET" && !p.startsWith("/api/") &&
      !(await validVisitorToken(req.cookies.get(VISITOR_COOKIE)?.value))) {
    return new NextResponse(visitorCheckPage(await visitorToken(), p), {
      status: 200,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Content-Type": "text/html; charset=utf-8", Vary: "Cookie" },
    });
  }
  // Canonicalize incoming legacy URLs before next-intl rewrites the English route internally.
  if (p === "/en" || p.startsWith("/en/")) {
    const canonical = req.nextUrl.clone();
    canonical.pathname = p.slice(3) || "/";
    return NextResponse.redirect(canonical, 308);
  }
  // Hub slugs are lower case (QA D4 F-9). Redirect here, before the page: a redirect rendered by an ISR page is cached under
  // a path that a case-insensitive file system shares with the lower-case one, which made "/london" redirect to itself.
  if (HUB_CASE.test(p) && /[A-Z]/.test(p.slice(p.lastIndexOf("/")))) {
    const lower = req.nextUrl.clone();
    lower.pathname = p.slice(0, p.lastIndexOf("/")) + p.slice(p.lastIndexOf("/")).toLowerCase();
    return NextResponse.redirect(lower, 308);
  }
  // Filtered Worldwide/Tech lists: bot gate (2026-12-07, a proxy-network scraper took the site down; see lib/bot-gate.ts),
  // then a speed limit per address (2026-12-05) and a ceiling for the whole site. None of these reads the database.
  if (req.method === "GET" && isFilteredWorldList(p, req.nextUrl.searchParams)) {
    const plain = p.replace(/\/$/, "");
    const html = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Content-Type": "text/html; charset=utf-8" };
    if (impossibleFilters(req.nextUrl.searchParams)) {
      const to = req.nextUrl.clone();
      to.pathname = plain;
      to.search = "";
      return NextResponse.redirect(to, 302);
    }
    if (!(await validVisitorToken(req.cookies.get(VISITOR_COOKIE)?.value))) {
      // A client-side navigation gets the same HTML: the router sees it is not an RSC payload and loads the page in full.
      return new NextResponse(visitorCheckPage(await visitorToken(), plain), { status: 200, headers: { ...html, Vary: "Cookie" } });
    }
    const wait = filterLimiter.check(p, req.nextUrl.searchParams, req.headers);
    if (wait !== null) {
      return new NextResponse(tooManyFiltersPage(wait), { status: 429, headers: { ...html, "Retry-After": String(wait) } });
    }
    const busy = globalFilterLimiter.check();
    if (busy !== null) {
      return new NextResponse(filtersBusyPage(busy, plain), { status: 503, headers: { ...html, "Retry-After": String(busy) } });
    }
  }
  // App + Academy maintenance (cutover/rollback): their pages, server actions and APIs answer 503; the site is untouched.
  const scope = maintenanceScope(p);
  if (scope) {
    const m = await readMaintenance();
    if (m.on && !(await maintenanceBypass(req.cookies.get(BYPASS_COOKIE)?.value))) {
      const headers = { "Retry-After": retryAfter(m.until), "Cache-Control": "no-store" };
      if (scope === "api" || req.method !== "GET") return NextResponse.json({ error: "maintenance" }, { status: 503, headers });
      return new NextResponse(maintenancePage(p, m.until), { status: 503, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
    }
  }
  if (p.startsWith("/api/")) return NextResponse.next();
  if (p === "/auth/callback") return NextResponse.next();
  const appPath = /^\/(?:(?:pt|es)\/)?app(?:\/|$)/.test(p);
  const externalSupportPath = /^\/(?:(?:pt|es)\/)?ajuda-soji-app(?:\/|$)/.test(p);
  const academyPath = /^\/(?:(?:pt|es)\/)?academy(?:\/|$)/.test(p);
  const refreshed = new NextResponse();
  // Cheap env pre-check first: the proxy runs on every page request, and the Supabase/Prisma modules are only loaded when
  // Supabase Auth is on (local runs, or production after the cutover switch APP_DB_PROD_ALLOWED=1).
  const authPilot = process.env.APP_SUPABASE_AUTH === "1" && process.env.APP_DB === "supabase" &&
    (process.env.NODE_ENV !== "production" || process.env.APP_DB_PROD_ALLOWED === "1");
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
  } else if (/^\/(?:fr|de|it|hi)\/app(?:\/|$)/.test(p)) {
    // APP-539 QA M2: the App has no fr/de/it/hi; its root layout sends these to the same page in English, so it needs the path.
    const headers = new Headers(req.headers);
    headers.set("x-app-path", (p + req.nextUrl.search).slice(0, 300));
    res = intl(new NextRequest(req, { headers }));
  } else {
    res = externalSupportPath ? appIntl(req) : intl(req);
  }
  // APP-545: development-only artificial delay for App pages and server actions (`?slow=ms`), to see the skeletons.
  if (appPath) {
    const slow = slowDelay(process.env.NODE_ENV, req.nextUrl.searchParams.get("slow"), req.cookies.get(SLOW_COOKIE)?.value);
    if (slow.delay > 0) await new Promise((r) => setTimeout(r, slow.delay));
    if (slow.set) res.cookies.set(SLOW_COOKIE, slow.set, { path: "/", sameSite: "lax", httpOnly: true });
    if (slow.clear) res.cookies.delete(SLOW_COOKIE);
    // APP-554 F2-I5: the invite code from the landing, kept for whichever sign-up creates the account.
    const invite = inviteCookieFromRequest(p, req.nextUrl.searchParams.get("ref"));
    if (invite) res.cookies.set(REFERRAL_COOKIE, invite, { path: "/", sameSite: "lax", httpOnly: true, maxAge: REFERRAL_COOKIE_MAX_AGE });
  }
  for (const cookie of refreshed.cookies.getAll()) res.cookies.set(cookie);
  for (const name of ["Cache-Control", "Expires", "Pragma"]) {
    const value = refreshed.headers.get(name);
    if (value) res.headers.set(name, value);
  }
  return res;
}

export const config = {
  // /api is matched only so App/Academy APIs can answer 503 during maintenance; every other API passes straight through.
  matcher: ["/((?!admin|go/|og/|feed/|mcp(?:/|$)|_next|_vercel|.*\\..*).*)", "/api/:path*"],
};
