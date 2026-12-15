import type { AppSettings, OndaBMoment } from "@/lib/app/settings";

/**
 * Onda B of the SOJI App sales plan (AUDITORIA_JOBLIME_FUNCIONALIDADES_VENDAS_2026-12-13 §5.2–5.5; Pedro's polls of
 * 2026-12-13). Pure: no database, no clock of its own.
 *
 * - Prices: 7-day pass 6,90 € (one payment, no renewal), 19 €/month, 45 € every 3 months, 190 €/year. Same price for every
 *   country (the regional 50 % ends) and for both founder groups (they keep their extra: the 2nd month free).
 * - Every sale point shows the old price struck through next to the new one (Pedro): 29 € → 19 € a month, 290 € → 190 € a
 *   year, and the quarter against three months at the old price (87 € → 45 €). The pass is a new product: it has no old
 *   price, so it shows "no renewal" instead of an invented one (Pedro chose the honest anchor). `onda_b_anchor=off` hides
 *   every struck price at once.
 * - No free week for accounts created after `onda_b_since`; a 14-day refund guarantee is said next to the price.
 */

export type OndaBPlan = "pass" | "month" | "quarter" | "year";
export const ONDA_B_PLANS: readonly OndaBPlan[] = ["pass", "month", "quarter", "year"];

/** Prices in cents (EUR, VAT included). */
export const ONDA_B_PRICE: Record<OndaBPlan, number> = { pass: 690, month: 1900, quarter: 4500, year: 19000 };
/** The old price each plan is compared with (null: no honest old price). */
export const ONDA_B_WAS: Record<OndaBPlan, number | null> = { pass: null, month: 2900, quarter: 8700, year: 29000 };
/** A Pro subscription's billing period (the pass is not a subscription). */
export type ProPeriod = "month" | "quarter" | "year";
/**
 * Pro AI credits a MONTH by billing period (Pedro, 2026-12-15): monthly 40, every 3 months 50 a month, yearly 60 a month.
 * Offered Pro without a subscription counts as monthly (40). The 7-day pass keeps its own 10 (PLAN_CREDITS.pass).
 */
export const PRO_CREDITS: Record<ProPeriod, number> = { month: 40, quarter: 50, year: 60 };
/** Days of Pro a pass gives. */
export const PASS_DAYS = 7;
export const PASS_MS = PASS_DAYS * 86_400_000;
/** Refund window said next to the price (EU withdrawal right; Pedro's decision). */
export const GUARANTEE_DAYS = 14;

export const isOndaBPlan = (x: unknown): x is OndaBPlan => typeof x === "string" && (ONDA_B_PLANS as readonly string[]).includes(x);

type ModeSettings = Pick<AppSettings, "ondaB" | "ondaBPreview">;

/** Onda B for an account: on → everyone; preview → the listed e-mails; `?ondab=on|off` in development only. */
export function ondaBOn(settings: ModeSettings, account: { email?: string | null } | null, opts: { query?: string | null; env?: string } = {}): boolean {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && (opts.query === "on" || opts.query === "off")) return opts.query === "on";
  // Local screenshots only: SOJI_DEV_ONDA=on turns Ondas A and B on for the whole dev server (never outside development).
  if (env === "development" && process.env.SOJI_DEV_ONDA === "on") return true;
  if (settings.ondaB === "on") return true;
  if (settings.ondaB === "preview") {
    const email = account?.email?.trim().toLowerCase();
    return !!email && settings.ondaBPreview.includes(email);
  }
  return false;
}

/** Public pages (no account): only "on", or the development override. */
export function ondaBSiteOn(settings: ModeSettings, opts: { query?: string | null; env?: string } = {}): boolean {
  return ondaBOn({ ondaB: settings.ondaB === "on" ? "on" : "off", ondaBPreview: [] }, null, opts);
}

/** The `ondab` parameter of a path with its query (`x-app-path`), for the development override. */
export function ondaBQueryFromPath(path: string | null | undefined): string | null {
  if (!path) return null;
  const i = path.indexOf("?");
  return i < 0 ? null : new URLSearchParams(path.slice(i + 1)).get("ondab");
}

/**
 * Whether the free week can still be offered to this account. With Onda B on, only accounts created before `ondaBSince`
 * keep it (they were promised it at sign-up). Off: unchanged.
 */
export function trialOffered(on: boolean, since: Date | null, createdAt: Date | null | undefined): boolean {
  if (!on) return true;
  // The admin sets `since` the first time the switch leaves off; without it (development override) nobody gets the week.
  if (!since) return false;
  return !!createdAt && createdAt.getTime() < since.getTime();
}

/** The struck old price of a plan, or null (anchor switched off, or no honest old price). */
export const wasPrice = (plan: OndaBPlan, anchor: boolean): number | null => (anchor ? ONDA_B_WAS[plan] : null);

/** Whole percent saved against the old price (rounded down, so it never overstates). */
export function savedPct(plan: OndaBPlan): number | null {
  const was = ONDA_B_WAS[plan];
  return was ? Math.floor(((was - ONDA_B_PRICE[plan]) / was) * 100) : null;
}

/** Price per month of a plan, in cents (for "≈ 15 €/mês"). The pass has none. */
export function perMonth(plan: OndaBPlan): number | null {
  if (plan === "month") return ONDA_B_PRICE.month;
  if (plan === "quarter") return Math.round(ONDA_B_PRICE.quarter / 3);
  if (plan === "year") return Math.round(ONDA_B_PRICE.year / 12);
  return null;
}

/** Price per AI preparation of a pack, in cents, and the % saved against the smaller pack (the honest pack anchor). */
export function packUnit(packCents: { prep3: number; prep10: number }) {
  const u3 = Math.round(packCents.prep3 / 3);
  const u10 = Math.round(packCents.prep10 / 10);
  return { prep3: u3, prep10: u10, save10: u3 > 0 ? Math.floor(((u3 - u10) / u3) * 100) : 0 };
}

/** Lowest price on offer ("desde 6,90 €"). */
export const FROM_PRICE = Math.min(...ONDA_B_PLANS.map((p) => ONDA_B_PRICE[p]));

/** Euros for display: "19 €", "6,90 €", "€19" by locale; whole amounts without decimals. */
export function eur(cents: number, intl: string): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(intl, { style: "currency", currency: "EUR", minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(cents / 100);
}

export const INTL_OF: Record<string, string> = { en: "en-GB", pt: "pt-PT", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", hi: "hi-IN" };
export const intlOf = (locale: string | null | undefined) => INTL_OF[locale ?? "en"] ?? "en-GB";

/** A sale moment is shown only while Onda B is on for the account and its own switch is on. */
export const momentOn = (on: boolean, moments: readonly OndaBMoment[], m: OndaBMoment) => on && moments.includes(m);

/** Weekly job-detail allowance of the free plan: opened (distinct jobs this week) vs the limit. */
export function detailAllowance(opened: number, limit: number) {
  const used = Math.max(0, Math.floor(opened));
  return { used, limit, left: Math.max(0, limit - used), reached: used >= limit };
}

/** The counter moment shows when this few are left (or fewer). */
export const COUNTER_WARN_LEFT = 3;
