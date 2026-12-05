import { track } from "@/lib/track";

/**
 * Browser-side link between the match card and the apply popup on the same page: the card writes the last result per job
 * (only the % and the count, never the CV), the popup reads it; the popup asks the card to open. Memory only: nothing is
 * written to storage, so the result is gone when the page is left.
 */
export type StoredMatch = { percent: number; blocked: boolean; more: { n: number; capped: boolean } | null };

const results = new Map<string, StoredMatch>();
const listeners = new Set<() => void>();

export function setMatchResult(jobRef: string, r: StoredMatch | null) {
  if (r) results.set(jobRef, r);
  else results.delete(jobRef);
  for (const l of listeners) l();
}

export const getMatchResult = (jobRef: string) => results.get(jobRef) ?? null;

export function subscribeMatch(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * Jobs checked in this visit (sessionStorage, job references only, never the CV): the next Apply click for such a job goes
 * straight to the listing without the SOJI Pro popup (Pedro, 2026-12-05). Gone when the tab closes.
 */
export const MATCHED_JOBS_KEY = "soji-match-jobs";
type Store = Pick<Storage, "getItem" | "setItem">;
const tabStore = (): Store | null => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};
function matchedJobs(store: Store | null): string[] {
  try {
    const v = JSON.parse(store?.getItem(MATCHED_JOBS_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export function markJobMatched(jobRef: string, store: Store | null = tabStore()) {
  if (!store || !jobRef) return;
  const list = matchedJobs(store).filter((x) => x !== jobRef);
  list.push(jobRef);
  try {
    store.setItem(MATCHED_JOBS_KEY, JSON.stringify(list.slice(-50)));
  } catch {
    /* storage blocked: the popup shows as before */
  }
}
export const wasJobMatched = (jobRef: string, store: Store | null = tabStore()) => !!jobRef && matchedJobs(store).includes(jobRef);

/**
 * The country the visitor picked in the card on this page (memory only). The "Can I apply?" block answers for the host's geo
 * country; once the visitor picks another one in the card, that block steps aside so the page never shows two countries.
 */
let picked = "";
const pickListeners = new Set<() => void>();
export function setPickedCountry(code: string) {
  picked = /^[A-Z]{2}$/.test(code) && code !== "WW" ? code : "";
  for (const l of pickListeners) l();
}
export const getPickedCountry = () => picked;
export function subscribePickedCountry(cb: () => void) {
  pickListeners.add(cb);
  return () => {
    pickListeners.delete(cb);
  };
}

export const OPEN_CARD_EVENT = "soji:job-match-open";
export const MATCH_CARD_ID = "job-match";

/** Opens the card (if this page has one), scrolls to it and focuses its first field. */
export function openMatchCard() {
  if (typeof window === "undefined") return false;
  if (!document.getElementById(MATCH_CARD_ID)) return false;
  window.dispatchEvent(new Event(OPEN_CARD_EVENT));
  return true;
}

/** Counts a card event first-party (/api/jobs/match/event) and in GA4 when the visitor accepted analytics. */
export function sendMatchEvent(ev: "match_card_click" | "pro_cta_click" | "match_popup_click", locale: string, params: Record<string, string | number> = {}) {
  track(ev, params);
  try {
    const payload = JSON.stringify({ ev, l: locale });
    if (!navigator.sendBeacon?.("/api/jobs/match/event", new Blob([payload], { type: "text/plain" }))) {
      void fetch("/api/jobs/match/event", { method: "POST", body: payload, keepalive: true }).catch(() => {});
    }
  } catch {
    /* counting never breaks the card */
  }
}
