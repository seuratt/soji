/**
 * Once-per-session bookkeeping (motion spec M9, M15): a moment that should play the first time something appears in a
 * browser session and never again until the tab is closed. Keys live in sessionStorage under one entry; a storage that
 * throws (private mode, blocked) plays nothing rather than replaying forever.
 */
export const ONCE_STORE_KEY = "soji:v2:once";
const MAX_KEYS = 500;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

/** True the first time `key` is claimed in this storage; false afterwards (and when storage is unavailable). */
export function claimOnce(storage: StorageLike | null | undefined, key: string): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(ONCE_STORE_KEY);
    const seen: string[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(seen)) return false;
    if (seen.includes(key)) return false;
    seen.push(key);
    storage.setItem(ONCE_STORE_KEY, JSON.stringify(seen.slice(-MAX_KEYS)));
    return true;
  } catch {
    return false;
  }
}

export function sessionStore(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}
