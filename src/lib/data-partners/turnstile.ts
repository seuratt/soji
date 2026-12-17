import "server-only";
import { verifyTurnstile } from "@/lib/app/cv-first/turnstile";

/**
 * Cloudflare Turnstile on the /data-partners form (brief §12): switches itself on when BOTH keys exist
 * (NEXT_PUBLIC_TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY, the same pair as the CV-first wizard). With no keys the form works
 * without it (honeypot + per-IP limit + work e-mail only), in development and in production alike: it never blocks a lead.
 */
export function dpTurnstileSiteKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const site = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  return site && env.TURNSTILE_SECRET_KEY?.trim() ? site : null;
}

export async function dpTurnstileOk(token: unknown, ip: string | null, env: NodeJS.ProcessEnv = process.env, fetcher: typeof fetch = fetch) {
  if (!dpTurnstileSiteKey(env)) return true;
  return verifyTurnstile(token, ip, env, fetcher);
}
