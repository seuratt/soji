import { createHash, randomBytes } from "node:crypto";
import { trustedClientIp } from "@/lib/client-ip";

/**
 * In-memory sliding-window limiter. Keys are hashed with a per-process random salt and live only in this process's memory:
 * nothing is written to disk or to the database, and a restart forgets everything.
 */
export function createRateLimiter(opts: { limit: number; windowMs: number; globalLimit?: number; maxKeys?: number; now?: () => number }) {
  const now = opts.now ?? Date.now;
  const salt = randomBytes(16);
  const hits = new Map<string, number[]>();
  let global: number[] = [];
  const maxKeys = opts.maxKeys ?? 5000;

  const prune = (list: number[], t: number) => {
    const from = t - opts.windowMs;
    let i = 0;
    while (i < list.length && list[i] <= from) i++;
    return i ? list.slice(i) : list;
  };

  return {
    /** Records one request for `key` and says whether it is allowed. `retryAfterSec` tells the client when to try again. */
    check(key: string): { ok: boolean; retryAfterSec: number } {
      const t = now();
      global = prune(global, t);
      if (opts.globalLimit && global.length >= opts.globalLimit) {
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((global[0] + opts.windowMs - t) / 1000)) };
      }
      const k = createHash("sha256").update(salt).update(key).digest("base64url").slice(0, 22);
      const list = prune(hits.get(k) ?? [], t);
      if (list.length >= opts.limit) {
        hits.set(k, list);
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((list[0] + opts.windowMs - t) / 1000)) };
      }
      list.push(t);
      hits.set(k, list);
      global.push(t);
      if (hits.size > maxKeys) {
        for (const [kk, v] of hits) if (prune(v, t).length === 0) hits.delete(kk);
        if (hits.size > maxKeys) hits.clear(); // under a flood of distinct keys, forget rather than grow without bound
      }
      return { ok: true, retryAfterSec: 0 };
    },
  };
}

/** The caller's address as seen behind the host's proxy. Used only as a short-lived limiter key, never stored or logged. */
export function clientKey(headers: Headers): string {
  return trustedClientIp(headers);
}
