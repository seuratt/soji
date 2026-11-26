/**
 * Pay of a job for the App v2 job row (APP-515, PLANO_REDESIGN_UX_UI.md §6 Vagas, decision R3.1).
 *
 * - SOJI jobs store `salaryMin`/`salaryMax` (whole units) and a currency. The publish API stores hourly rates; a value of
 *   1 000 or more cannot be an hourly rate, so the period is inferred: < 1 000 → per hour, < 20 000 → per month,
 *   otherwise per year (shown in thousands: "90–120 k US$/ano").
 * - Tech & Startups roles only have the ATS's free text (`salaryText`), trimmed and capped at 40 characters with "…".
 * - No pay → `null`; the row shows "Tarifa não indicada" in fg-3.
 *
 * Format by locale: pt/es put the symbol after the number ("45–60 US$/h", "14 €/h"); en before it ("$45–60/h").
 * Ranges use an en dash without spaces. Numbers are grouped by locale.
 */
/** Tech free text longer than this is cut with "…" (the panel shows it whole). */
export const PAY_TEXT_MAX = 40;

export type PayPeriod = "hour" | "month" | "year";

export type PayInput = {
  salary: { min: number | null; max: number | null; currency: string };
  salaryText?: string | null;
};

const PER: Record<string, Record<PayPeriod, string>> = {
  en: { hour: "/h", month: "/mo", year: "/yr" },
  pt: { hour: "/h", month: "/mês", year: "/ano" },
  es: { hour: "/h", month: "/mes", year: "/año" },
};

const TAG: Record<string, string> = { en: "en-US", pt: "pt-PT", es: "es-ES" };

/** Period of a stored SOJI rate (see the module note). */
export function payPeriod(max: number): PayPeriod {
  if (max < 1000) return "hour";
  if (max < 20000) return "month";
  return "year";
}

function symbol(currency: string, tag: string): string {
  try {
    const parts = new Intl.NumberFormat(tag, { style: "currency", currency }).formatToParts(1);
    return parts.find((p) => p.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
}

/** "45–60 US$/h" · "14 €/h" · "$45–60/h" · "90–120 k US$/ano" · "$90–120k/yr", or the Tech free text, or null when there is no pay. */
export function formatPay(job: PayInput, locale: string): string | null {
  const l = TAG[locale] ? locale : "en";
  const tag = TAG[l];
  const { min, max, currency } = job.salary;
  const lo = min ?? max;
  const hi = max ?? min;
  if (lo == null || hi == null || lo <= 0) {
    const text = job.salaryText?.replace(/\s+/g, " ").trim();
    if (!text) return null;
    return text.length > PAY_TEXT_MAX ? `${text.slice(0, PAY_TEXT_MAX - 1).trimEnd()}…` : text;
  }
  const top = Math.max(lo, hi);
  const period = payPeriod(top);
  const k = period === "year";
  const num = (n: number) => new Intl.NumberFormat(tag, { maximumFractionDigits: k ? 1 : 0 }).format(k ? n / 1000 : n);
  const range = lo === hi ? num(lo) : `${num(Math.min(lo, hi))}–${num(top)}`;
  const amount = k ? (l === "en" ? `${range}k` : `${range} k`) : range;
  const sym = symbol(currency || "USD", tag);
  const per = PER[l][period];
  return l === "en" ? `${sym}${amount}${per}` : `${amount} ${sym}${per}`;
}
