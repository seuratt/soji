/**
 * Words of the Worldwide filters added by SEO-23 (pay shown, days at the office) and of the pay line on its cards. EN/PT/ES like
 * the rest of the Worldwide copy; other languages fall back to English (those pages are noindex).
 */
const en = {
  salary: "Salary",
  salaryShown: "Salary shown",
  days: "Office days",
  dayBuckets: { "1-2": "1–2 days a week", "3": "3 days a week", "4+": "4+ days a week" } as Record<string, string>,
  per: { hour: "hour", month: "month", year: "year" } as Record<string, string>,
};
type FilterCopy = typeof en;
const pt: FilterCopy = {
  salary: "Salário",
  salaryShown: "Com salário indicado",
  days: "Dias no escritório",
  dayBuckets: { "1-2": "1–2 dias por semana", "3": "3 dias por semana", "4+": "4+ dias por semana" },
  per: { hour: "hora", month: "mês", year: "ano" },
};
const es: FilterCopy = {
  salary: "Salario",
  salaryShown: "Con salario indicado",
  days: "Días en la oficina",
  dayBuckets: { "1-2": "1–2 días a la semana", "3": "3 días a la semana", "4+": "4+ días a la semana" },
  per: { hour: "hora", month: "mes", year: "año" },
};

export const worldFilterCopy = (locale: string) => (locale === "pt" ? pt : locale === "es" ? es : en);

/** Pay periods on cards in the hub languages the filter copy does not cover (the hubs are indexed in all 7). */
const PER: Record<string, Record<string, string>> = {
  fr: { hour: "heure", month: "mois", year: "an" },
  de: { hour: "Stunde", month: "Monat", year: "Jahr" },
  it: { hour: "ora", month: "mese", year: "anno" },
  hi: { hour: "घंटा", month: "महीना", year: "साल" },
};

export const OFFICE_DAY_BUCKETS = ["1-2", "3", "4+"] as const;
export type OfficeDayBucket = (typeof OFFICE_DAY_BUCKETS)[number];

/** "$120,000–$150,000 / year", "£19 / hour" in the page's number style. */
export function formatWorldSalary(min: number | null, max: number | null, currency: string | null, period: string | null, locale: string): string | null {
  if (min === null || !currency || !period) return null;
  const c = worldFilterCopy(locale);
  const fmt = (n: number) => {
    try {
      return new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
    } catch {
      return `${currency} ${n}`;
    }
  };
  const range = max !== null && max !== min ? `${fmt(min)}–${fmt(max)}` : fmt(min);
  return `${range} / ${(PER[locale] ?? c.per)[period] ?? period}`;
}
