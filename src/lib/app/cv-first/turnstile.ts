import "server-only";

/**
 * Cloudflare Turnstile for the CV-first wizard's offered AI message (SPEC_WIZARD_CV_PRIMEIRO decision 13). The keys are
 * Pedro's to create (TURNSTILE_SECRET_KEY on the server, NEXT_PUBLIC_TURNSTILE_SITE_KEY in the page). Without them:
 * development uses Cloudflare's published test keys (always pass); production refuses the offer, so the message is
 * written only after the account exists. Never logs the token.
 */
const TEST_SECRET = "1x0000000000000000000000000000000AA";
export const TEST_SITE_KEY = "1x00000000000000000000AA";

export function turnstileSiteKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const k = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  if (k) return k;
  return env.NODE_ENV === "production" ? null : TEST_SITE_KEY;
}

function secret(env: NodeJS.ProcessEnv): string | null {
  const s = env.TURNSTILE_SECRET_KEY?.trim();
  if (s) return s;
  return env.NODE_ENV === "production" ? null : TEST_SECRET;
}

export async function verifyTurnstile(token: unknown, ip: string | null, env: NodeJS.ProcessEnv = process.env, fetcher: typeof fetch = fetch): Promise<boolean> {
  const s = secret(env);
  if (!s || typeof token !== "string" || !token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret: s, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const r = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return false;
    const j = (await r.json()) as { success?: boolean };
    return j.success === true;
  } catch {
    return false;
  }
}
