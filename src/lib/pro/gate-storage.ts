/**
 * Browser state shared by the SOJI Pro popup on "Apply" on the site and in the App (spec POPUP_PRO_CANDIDATAR_2026-11-26).
 * Every read and write is guarded: private windows and blocked storage simply show the popup.
 */

const HIDE_KEY = "soji-pro-apply-hide";
/** Written by the App shell: "1" while the account has a paid plan, removed otherwise. */
export const PRO_MEMBER_KEY = "soji-pro-member";

export const lisbonDay = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(d);

/** True for paid accounts and for the rest of the Lisbon day after "Don't show again today". */
export function skipProGate(): boolean {
  try {
    return window.localStorage.getItem(PRO_MEMBER_KEY) === "1" || window.localStorage.getItem(HIDE_KEY) === lisbonDay();
  } catch {
    return false;
  }
}

export function hideProGateToday() {
  try {
    window.localStorage.setItem(HIDE_KEY, lisbonDay());
  } catch {
    /* ignore */
  }
}

/** Monthly price as a daily figure (30-day month), rounded to the cent: €19 → 63 cents. */
export const dailyCents = (monthCents: number) => Math.round(monthCents / 30);

export function eurFromCents(cents: number, locale: string, digits: number) {
  const opts = { style: "currency", currency: "EUR", minimumFractionDigits: digits, maximumFractionDigits: digits } as const;
  try {
    return new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, opts).format(cents / 100);
  } catch {
    return new Intl.NumberFormat("en", opts).format(cents / 100);
  }
}
