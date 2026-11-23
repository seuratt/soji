/**
 * The caller's IP as seen behind Hostinger's proxy (security audit S4). One function for every rate limit and IP allow-list.
 *
 * The first X-Forwarded-For value is whatever the client sent when the proxy appends instead of replacing, so it is not trusted.
 * Configuration (environment):
 *   CLIENT_IP_HEADER   a header only the proxy sets (e.g. "x-real-ip"). Used when present.
 *   TRUSTED_PROXY_HOPS how many proxies append to X-Forwarded-For in front of the app: the client IP is that many entries from
 *                      the right. Unset = legacy behaviour (first value) until the real chain behind Hostinger is confirmed with
 *                      /api/admin/ip-check — guessing wrong would put every visitor behind one IP and trip the limits for all.
 */
export function trustedClientIp(headers: Headers, env: NodeJS.ProcessEnv = process.env): string {
  const named = env.CLIENT_IP_HEADER?.trim().toLowerCase();
  if (named) {
    const v = headers.get(named)?.split(",").pop()?.trim();
    if (v) return v;
  }
  const chain = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const hops = Number(env.TRUSTED_PROXY_HOPS);
  if (chain.length) return Number.isInteger(hops) && hops >= 1 && hops <= 5 ? chain[Math.max(0, chain.length - hops)]! : chain[0]!;
  return headers.get("x-real-ip")?.trim() || "unknown";
}
