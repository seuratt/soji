/**
 * In-memory fixed-window limit per key (one Node process on the VPS). For public, no-account actions that cost CPU but
 * store nothing (CV Studio public parse and check, 2026-12-14). A restart resets it, which is fine for that purpose.
 */
const buckets = new Map<string, { start: number; n: number }>();

export function allowHit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const b = buckets.get(key);
  if (!b || now - b.start >= windowMs) {
    buckets.set(key, { start: now, n: 1 });
    if (buckets.size > 50_000) for (const [k, v] of buckets) if (now - v.start >= windowMs) buckets.delete(k);
    return true;
  }
  if (b.n >= limit) return false;
  b.n += 1;
  return true;
}
