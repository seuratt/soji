/** Sends a GA4 event. A no-op unless the visitor accepted analytics (gtag is only loaded after consent). */
export function track(event: string, params: Record<string, string | number | boolean | undefined> = {}) {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === "function") gtag("event", event, params);
}

/**
 * A sign-up counts only for a genuinely new (or re-activated) subscriber: not for an address already on the list and
 * not for the honeypot (which reports success without a flag). Mirrors what the database records.
 */
export function trackSignup(
  state: { isNew?: boolean; reactivated?: boolean },
  params: { source: string; context?: string; variant?: string; locale?: string },
) {
  if (!state.isNew && !state.reactivated) return;
  track("newsletter_signup", { ...params, is_new: !!state.isNew });
}

/** Marks this browser as subscribed so capture forms stop asking. */
export const SUBSCRIBED_KEY = "soji-subscribed";

export function markSubscribed() {
  try {
    window.localStorage.setItem(SUBSCRIBED_KEY, "1");
  } catch {
    /* storage unavailable: the form may be shown again, which is acceptable */
  }
}

export function isSubscribed() {
  try {
    return window.localStorage.getItem(SUBSCRIBED_KEY) === "1";
  } catch {
    return false;
  }
}

/** For useSyncExternalStore: re-read when another tab subscribes. */
export function onSubscribedChange(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}
