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
