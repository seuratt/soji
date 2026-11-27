/**
 * APP-545 · development-only artificial delay to look at loading states (skeletons) without a slow network.
 * `?slow=800` on any App URL sets the `v2slow` cookie; while it is set, the proxy waits that many ms before answering App
 * pages and server actions. `?slow=0` clears it. Never active outside `NODE_ENV=development`.
 */
export const SLOW_COOKIE = "v2slow";
export const SLOW_MAX_MS = 5000;

/** Delay in ms for this request (0 = none). `env` is NODE_ENV; `query` the `slow` param; `cookie` the cookie value. */
export function slowDelay(env: string | undefined, query: string | null, cookie: string | undefined): { delay: number; set?: string; clear?: boolean } {
  if (env !== "development") return { delay: 0 };
  const parse = (v: string | null | undefined) => {
    if (v == null || !/^\d{1,5}$/.test(v)) return null;
    return Math.min(SLOW_MAX_MS, Number(v));
  };
  const q = parse(query);
  if (q === 0) return { delay: 0, clear: true };
  if (q != null) return { delay: q, set: String(q) };
  const c = parse(cookie);
  return { delay: c ?? 0 };
}
