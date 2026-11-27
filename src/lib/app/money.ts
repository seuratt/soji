/** Money formatting for the app (APP-023). Amounts are minor units (cents) to avoid float drift in sums. */

/** App locales are Portugal-first: "pt" formats as pt-PT ("962,40 €"), not Brazilian Portuguese. */
export const intlLocale = (locale: string) => ({ pt: "pt-PT", es: "es-ES" })[locale] ?? locale;

export function formatMoney(cents: number, currency: string, locale: string, opts: { sign?: boolean } = {}) {
  const f = new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
  const s = f.format(Math.abs(cents) / 100);
  if (!opts.sign) return cents < 0 ? `−${s}` : s;
  // APP-508/527: zero has no sign ("0,00 €", never "+0,00 €").
  if (cents === 0) return s;
  return `${cents < 0 ? "−" : "+"}${s}`;
}

/** Share of a part in a whole, rounded, 0 when the whole is 0. */
export const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Regional-indicator flag for a currency's usual country (display only; unknown → no flag). */
const CURRENCY_COUNTRY: Record<string, string> = { USD: "US", EUR: "EU", GBP: "GB", BRL: "BR", CAD: "CA", AUD: "AU", CHF: "CH", INR: "IN", MXN: "MX" };
export function currencyFlag(code: string) {
  const cc = CURRENCY_COUNTRY[code.toUpperCase()];
  return cc ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "";
}

/**
 * Real hourly rate (APP-524): the one rule every screen uses for "€/h real", so a platform never shows two numbers.
 *
 * - Money: PAID income only, in the account's current base currency (cents already converted with the rate frozen when the
 *   entry was saved, i.e. the payment day). Pending income never counts. Entries in another base currency are skipped.
 * - Hours: minutes from the hour log (ProSession) of the same platform and period. When the platform has no logged minutes in
 *   the period, the `hours` typed on its PAID income entries are used instead. The two sources are never added together, even
 *   when sessions cover only part of the period: mixing them double-counts work logged both ways, so a platform with some
 *   sessions uses sessions only (its €/h can read high if the rest of the hours were only typed on entries).
 * - A PAID entry without a base-currency value (no ECB rate that day, or saved in another base currency) makes the rate
 *   unknown: `perHourCents` is null with `reason: "missing_fx"`, never a silently lower number.
 * - Shown only with ≥ 30 minutes and > 0 paid; otherwise `perHourCents` is null ("—").
 * - Rows are keyed by `hourlyKey` (trimmed, lower case, single spaces). The caller decides the period and, when it knows the
 *   work an entry belongs to, passes the work's company as the platform.
 */
export const REAL_HOURLY_MIN_MINUTES = 30;

export const hourlyKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

export type HourlyPayment = { platform: string | null; status: "PAID" | "PENDING" | string; baseCents: number | null; hours?: number | null };
export type HourlySession = { platform: string; minutes: number };
export type HourlyReason = "missing_fx" | "too_few_minutes" | "nothing_paid";
export type HourlyRow = { key: string; platform: string; paidCents: number; minutes: number; source: "sessions" | "entries" | null; perHourCents: number | null; reason: HourlyReason | null };

/** The platform an income entry counts for: the linked work's company when there is one, else the platform typed on it. */
export const hourlyPlatform = (e: { platform: string | null; workId?: string | null }, workCompany: Map<string, string>) =>
  (e.workId && workCompany.get(e.workId)) || e.platform;

export function realHourly(input: { payments: HourlyPayment[]; sessions: HourlySession[] }): Map<string, HourlyRow> {
  const rows = new Map<string, HourlyRow & { entryMinutes: number; missingBase: boolean }>();
  const row = (name: string) => {
    const key = hourlyKey(name);
    if (!key) return null;
    let r = rows.get(key);
    if (!r) {
      r = { key, platform: name.trim(), paidCents: 0, minutes: 0, source: null, perHourCents: null, reason: null, entryMinutes: 0, missingBase: false };
      rows.set(key, r);
    }
    return r;
  };
  for (const p of input.payments) {
    if (p.status !== "PAID" || !p.platform) continue;
    const r = row(p.platform);
    if (!r) continue;
    if (p.baseCents != null) r.paidCents += p.baseCents;
    else r.missingBase = true;
    if (p.hours != null && p.hours > 0) r.entryMinutes += Math.round(p.hours * 60);
  }
  for (const s of input.sessions) {
    if (!(s.minutes > 0)) continue;
    const r = row(s.platform);
    if (r) r.minutes += s.minutes;
  }
  const out = new Map<string, HourlyRow>();
  for (const { entryMinutes, missingBase, ...r } of rows.values()) {
    if (r.minutes > 0) r.source = "sessions";
    else if (entryMinutes > 0) {
      r.minutes = entryMinutes;
      r.source = "entries";
    }
    r.reason = missingBase ? "missing_fx" : r.paidCents <= 0 ? "nothing_paid" : r.minutes < REAL_HOURLY_MIN_MINUTES ? "too_few_minutes" : null;
    r.perHourCents = r.reason ? null : Math.round((r.paidCents * 60) / r.minutes);
    out.set(r.key, r);
  }
  return out;
}

/** Shared help text for every "€/h real" number. */
export const REAL_HOURLY_HELP: Record<string, string> = {
  pt: "Valor recebido ÷ horas registadas, ao câmbio do dia em que registaste o ganho.",
  en: "Money received ÷ hours logged, at the exchange rate of the day you logged the income.",
  es: "Importe recibido ÷ horas registradas, al cambio del día en que registraste el ingreso.",
};

/** Why a "€/h real" shows "—" when the cause is a missing exchange rate (tooltip). */
export const REAL_HOURLY_MISSING_FX: Record<string, string> = {
  pt: "Falta o câmbio de uma entrada.",
  en: "One entry is missing its exchange rate.",
  es: "Falta el cambio de una entrada.",
};
