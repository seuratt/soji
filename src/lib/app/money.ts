/** Money formatting for the app (APP-023). Amounts are minor units (cents) to avoid float drift in sums. */

/** App locales are Portugal-first: "pt" formats as pt-PT ("962,40 €"), not Brazilian Portuguese. */
export const intlLocale = (locale: string) => ({ pt: "pt-PT", es: "es-ES" })[locale] ?? locale;

export function formatMoney(cents: number, currency: string, locale: string, opts: { sign?: boolean } = {}) {
  const f = new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
  const s = f.format(Math.abs(cents) / 100);
  if (!opts.sign) return cents < 0 ? `−${s}` : s;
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
 *   the period, the `hours` typed on its PAID income entries are used instead. The two sources are never added together.
 * - Shown only with ≥ 30 minutes and > 0 paid; otherwise `perHourCents` is null ("—").
 * - Rows are keyed by `hourlyKey` (trimmed, lower case, single spaces). The caller decides the period and, when it knows the
 *   work an entry belongs to, passes the work's company as the platform.
 */
export const REAL_HOURLY_MIN_MINUTES = 30;

export const hourlyKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

export type HourlyPayment = { platform: string | null; status: "PAID" | "PENDING" | string; baseCents: number | null; hours?: number | null };
export type HourlySession = { platform: string; minutes: number };
export type HourlyRow = { key: string; platform: string; paidCents: number; minutes: number; source: "sessions" | "entries" | null; perHourCents: number | null };

export function realHourly(input: { payments: HourlyPayment[]; sessions: HourlySession[] }): Map<string, HourlyRow> {
  const rows = new Map<string, HourlyRow & { entryMinutes: number }>();
  const row = (name: string) => {
    const key = hourlyKey(name);
    if (!key) return null;
    let r = rows.get(key);
    if (!r) {
      r = { key, platform: name.trim(), paidCents: 0, minutes: 0, source: null, perHourCents: null, entryMinutes: 0 };
      rows.set(key, r);
    }
    return r;
  };
  for (const p of input.payments) {
    if (p.status !== "PAID" || !p.platform) continue;
    const r = row(p.platform);
    if (!r) continue;
    if (p.baseCents != null) r.paidCents += p.baseCents;
    if (p.hours != null && p.hours > 0) r.entryMinutes += Math.round(p.hours * 60);
  }
  for (const s of input.sessions) {
    if (!(s.minutes > 0)) continue;
    const r = row(s.platform);
    if (r) r.minutes += s.minutes;
  }
  const out = new Map<string, HourlyRow>();
  for (const { entryMinutes, ...r } of rows.values()) {
    if (r.minutes > 0) r.source = "sessions";
    else if (entryMinutes > 0) {
      r.minutes = entryMinutes;
      r.source = "entries";
    }
    r.perHourCents = r.minutes >= REAL_HOURLY_MIN_MINUTES && r.paidCents > 0 ? Math.round((r.paidCents * 60) / r.minutes) : null;
    out.set(r.key, r);
  }
  return out;
}

/** Shared help text for every "€/h real" number. */
export const REAL_HOURLY_HELP: Record<string, string> = {
  pt: "Valor recebido ÷ horas registadas, à taxa do dia do pagamento.",
  en: "Money received ÷ hours logged, at the rate of the payment day.",
  es: "Importe recibido ÷ horas registradas, al cambio del día del pago.",
};
