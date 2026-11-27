import { pickForYou } from "./for-you-pick";
import { isFreshJob } from "./job-row";

/**
 * Side-nav badge on Vagas (APP-522, carry-over from APP-514/515): how many of the picks for you (`pickForYou`, the
 * same list as Vagas › Para ti) are new, with the same rule as the row's "Nova" chip (published < 72 h ago).
 */
export function freshForYouCount<T extends { matched: boolean; score: number | null; elig: { status: string } | null; createdAt: string }>(jobs: T[], now: Date): number {
  return pickForYou(jobs).filter((j) => isFreshJob(j.createdAt, now)).length;
}

/**
 * Called by the shell after paint (QA M3), on each full load: the count is kept per account and locale (process memory,
 * small). Stale-while-revalidate: within 5 minutes the cached value; after that the stale value is returned at once
 * and a refresh runs in the background (one at a time per key).
 */
const TTL_MS = 5 * 60_000;
const MAX = 2000;
const memo = new Map<string, { at: number; n: number }>();
const pending = new Map<string, Promise<number>>();

function refresh(key: string, load: () => Promise<number>, now: number): Promise<number> {
  const running = pending.get(key);
  if (running) return running;
  const p = load()
    .then((n) => {
      if (memo.size >= MAX && !memo.has(key)) memo.delete(memo.keys().next().value as string);
      memo.set(key, { at: now, n });
      return n;
    })
    .finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

export async function cachedFreshForYouCount(key: string, load: () => Promise<number>, now = Date.now()): Promise<number> {
  const hit = memo.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.n;
  if (hit) {
    refresh(key, load, now).catch(() => {});
    return hit.n;
  }
  return refresh(key, load, now);
}

/** Tests only. */
export function clearForYouBadgeCache() {
  memo.clear();
  pending.clear();
}
