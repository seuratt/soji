/**
 * Keeps the result of an async function for `ttlMs`. Callers that arrive while it is being built share that one build, and a failed build
 * is not kept, so the next call tries again.
 */
export function memoizeAsync<T>(fn: () => Promise<T>, ttlMs: number, now: () => number = Date.now): () => Promise<T> {
  let cache: { at: number; value: Promise<T> } | null = null;
  return () => {
    const t = now();
    if (cache && t - cache.at < ttlMs) return cache.value;
    const value = fn();
    cache = { at: t, value };
    value.catch(() => {
      if (cache?.value === value) cache = null;
    });
    return value;
  };
}
