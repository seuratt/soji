/**
 * Supabase settings (spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 §6, B0a/B4).
 * - NEXT_PUBLIC_SUPABASE_URL           https://<ref>.supabase.co (public)
 * - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY sb_publishable_… (public: browser login only; RLS denies every table, DEC-18)
 * - SUPABASE_SECRET_KEY                 sb_secret_… (server only: Auth admin + Storage). Never in a client bundle.
 * - SUPABASE_DB_URL / SUPABASE_DB_DIRECT_URL  Postgres (see src/lib/supabase-db.ts)
 */
export const supabaseUrl = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const supabaseAuthReady = () => !!(supabaseUrl() && supabasePublishableKey());

/** This integration is limited to a development service on the same machine. */
export function requireLocalHttp(raw: string) {
  const url = new URL(raw);
  if (!["http:", "https:"].includes(url.protocol) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("The Supabase integration requires a local HTTP origin");
  }
  return url.origin;
}

/**
 * Cutover switch (APP_DB_PROD_ALLOWED=1, set only at the Supabase cutover with Pedro's approval). Without it the App and
 * Academy stay on MySQL in production whatever APP_DB says, and every Supabase service must be on this machine.
 */
export const prodSupabaseAllowed = (env: NodeJS.ProcessEnv = process.env) => env.APP_DB_PROD_ALLOWED === "1";
const LOCAL = ["localhost", "127.0.0.1", "[::1]"];
const bareOrigin = (url: URL) => !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;

/** Supabase API origin: a local service, or with the cutover switch the project's https://<ref>.supabase.co. */
export function requireSupabaseOrigin(raw: string) {
  const url = new URL(raw);
  if (bareOrigin(url) && ["http:", "https:"].includes(url.protocol) && LOCAL.includes(url.hostname)) return url.origin;
  if (prodSupabaseAllowed() && bareOrigin(url) && url.protocol === "https:" && /^[a-z0-9]{20}\.supabase\.co$/.test(url.hostname)) return url.origin;
  throw new Error("The Supabase integration requires a local origin, or the project origin with APP_DB_PROD_ALLOWED=1");
}

/** Origin the auth e-mails and OAuth return to: local, or with the cutover switch the public site over https. */
export function requireAppOrigin(raw: string, site: string) {
  const url = new URL(raw);
  if (bareOrigin(url) && ["http:", "https:"].includes(url.protocol) && LOCAL.includes(url.hostname)) return url.origin;
  if (prodSupabaseAllowed() && bareOrigin(url) && url.protocol === "https:" && url.host === new URL(site).host) return url.origin;
  throw new Error("Auth must return to a local origin, or to the site with APP_DB_PROD_ALLOWED=1");
}

export function localSupabaseFetch(input: RequestInfo | URL, init?: RequestInit) {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== requireSupabaseOrigin(supabaseUrl())) throw new Error("Supabase request left the configured origin");
  const timeout = AbortSignal.timeout(12_000);
  return fetch(input, {
    ...init,
    redirect: "error",
    cache: "no-store",
    signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
}
