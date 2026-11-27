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
 * The shell layout renders on every full load and on each `router.refresh()`; scoring the whole job list each time
 * would be wasteful, so the count is kept per account and locale for a few minutes (process memory, small).
 */
const TTL_MS = 5 * 60_000;
const MAX = 2000;
const memo = new Map<string, { at: number; n: number }>();

export async function cachedFreshForYouCount(key: string, load: () => Promise<number>, now = Date.now()): Promise<number> {
  const hit = memo.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.n;
  const n = await load();
  if (memo.size >= MAX) memo.delete(memo.keys().next().value as string);
  memo.set(key, { at: now, n });
  return n;
}

/** Tests only. */
export function clearForYouBadgeCache() {
  memo.clear();
}
