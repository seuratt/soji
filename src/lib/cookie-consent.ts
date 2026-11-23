export type CookieConsent = {
  necessary: true;
  analytics: boolean;
  timestamp: string;
};

const STORAGE_KEY = "soji-cookie-consent";

export function getCookieConsent(): CookieConsent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CookieConsent;
  } catch {
    return null;
  }
}

export function setCookieConsent(analytics: boolean) {
  if (typeof window === "undefined") return;
  const consent: CookieConsent = {
    necessary: true,
    analytics,
    timestamp: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
  } catch {
    /* storage blocked (Safari private mode): the choice applies to this visit only */
  }
  window.dispatchEvent(new CustomEvent("soji-cookie-consent-changed", { detail: consent }));
  return consent;
}

export function hasAnalyticsConsent(): boolean {
  return getCookieConsent()?.analytics ?? false;
}
