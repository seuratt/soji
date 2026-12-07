/**
 * Edge guard (incident 2026-12-07). Cloudflare sits in front of hiring.sojistudio.com and blocks the proxy-network scraper at
 * its edge. Anyone who knows the origin address can skip Cloudflare by connecting to Hostinger directly, so a Cloudflare
 * Transform Rule adds the `x-soji-edge` request header with a shared secret, and the proxy checks it here.
 *
 * Environment:
 *   EDGE_SECRET  the value Cloudflare sends (at least 24 characters). Unset or too short = guard off, every request passes.
 *   EDGE_MODE    "hard": a request without the right header gets 403.
 *                anything else (default "soft"): such a request must carry the visitor mark (soji_v) on every page, like the
 *                filtered lists. Browsers pass after one quick reload; clients that do not run JavaScript never reach a page.
 *                Soft exists for the days while DNS moves to Cloudflare, when some real visitors still arrive another way.
 */
export const EDGE_HEADER = "x-soji-edge";
export type EdgeVerdict = "pass" | "soft" | "block";

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function edgeVerdict(headers: Headers, env: NodeJS.ProcessEnv = process.env): EdgeVerdict {
  const secret = env.EDGE_SECRET?.trim() ?? "";
  if (secret.length < 24) return "pass";
  const sent = headers.get(EDGE_HEADER)?.trim() ?? "";
  if (sent && sameText(sent, secret)) return "pass";
  return env.EDGE_MODE?.trim().toLowerCase() === "hard" ? "block" : "soft";
}
