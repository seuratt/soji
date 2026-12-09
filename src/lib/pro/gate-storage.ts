/**
 * Browser state shared by the SOJI Pro popup on "Apply" on the site and in the App (spec POPUP_PRO_CANDIDATAR_2026-11-26).
 * Every read and write is guarded: private windows and blocked storage simply show the popup.
 */

const HIDE_KEY = "soji-pro-apply-hide";
/** Written by the App shell: "1" while the account has a paid plan, removed otherwise. */
export const PRO_MEMBER_KEY = "soji-pro-member";

export const lisbonDay = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(d);

/** Set when this browser saved a founder seat from the popup: no point asking again while subscriptions are closed. */
const SEAT_KEY = "soji-pro-seat";

/**
 * True for paid accounts, for the rest of the Lisbon day after "Don't show again today", and (while the popup offers the
 * founder seat) once this browser has saved one. When subscriptions open (mode "open") the seat no longer hides it.
 */
export function skipProGate(mode: "open" | "seat" = "seat"): boolean {
  try {
    const ls = window.localStorage;
    return ls.getItem(PRO_MEMBER_KEY) === "1" || ls.getItem(HIDE_KEY) === lisbonDay() || (mode === "seat" && ls.getItem(SEAT_KEY) === "1");
  } catch {
    return false;
  }
}

/** Called by the App shell on every load: "1" while the account has a paid plan, removed otherwise. */
export function syncProMember(paid: boolean) {
  try {
    if (paid) window.localStorage.setItem(PRO_MEMBER_KEY, "1");
    else window.localStorage.removeItem(PRO_MEMBER_KEY);
  } catch {
    /* ignore */
  }
}

/** Leaving the founder list (link in the e-mail) gives the popup back to this browser. */
export function forgetProSeat() {
  try {
    window.localStorage.removeItem(SEAT_KEY);
  } catch {
    /* ignore */
  }
}

export function rememberProSeat() {
  try {
    window.localStorage.setItem(SEAT_KEY, "1");
  } catch {
    /* ignore */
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

/**
 * What the apply popup offers (Pedro 2026-11-26: switch by itself). "open" once the App is on, billing is on and sign-ups are
 * open: straight to the free week of SOJI Pro. Otherwise "seat": save a founder seat with the job.
 */
export function applyGateMode(s: { enabled: boolean; billingEnabled: boolean; signupOpen: boolean; appAdmissionsOpen: boolean }): "open" | "seat" {
  return s.enabled && s.billingEnabled && s.signupOpen && s.appAdmissionsOpen ? "open" : "seat";
}

/**
 * Sign-up link for the "open" popup. SOJI job slugs ride along (the App opens that job after sign-up); Tech refs do not.
 * The App speaks EN/PT/ES: other site languages (fr, de, it, hi) go straight to the English App sign-up.
 */
export function applyRegisterHref(locale: string, jobRef: string) {
  const l = locale === "pt" || locale === "es" ? locale : "en";
  const base = `${l === "en" ? "" : `/${l}`}/app/register?src=apply`;
  return /^[a-z0-9][a-z0-9-]{0,190}$/.test(jobRef) ? `${base}&job=${jobRef}` : base;
}
