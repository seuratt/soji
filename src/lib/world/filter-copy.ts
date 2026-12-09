/**
 * Words of the Worldwide filters added by SEO-23 (pay shown, days at the office) and of the pay line on its cards, in all 7
 * languages (QA D4 F-10: no French/English mix in the filter bar).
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

const fr: FilterCopy = {
  salary: "Salaire", salaryShown: "Salaire indiqué", days: "Jours au bureau",
  dayBuckets: { "1-2": "1–2 jours par semaine", "3": "3 jours par semaine", "4+": "4+ jours par semaine" }, per: { hour: "heure", month: "mois", year: "an" },
};
const de: FilterCopy = {
  salary: "Gehalt", salaryShown: "Gehalt angegeben", days: "Bürotage",
  dayBuckets: { "1-2": "1–2 Tage pro Woche", "3": "3 Tage pro Woche", "4+": "4+ Tage pro Woche" }, per: { hour: "Stunde", month: "Monat", year: "Jahr" },
};
const it: FilterCopy = {
  salary: "Stipendio", salaryShown: "Stipendio indicato", days: "Giorni in ufficio",
  dayBuckets: { "1-2": "1–2 giorni a settimana", "3": "3 giorni a settimana", "4+": "4+ giorni a settimana" }, per: { hour: "ora", month: "mese", year: "anno" },
};
const hi: FilterCopy = {
  salary: "वेतन", salaryShown: "वेतन बताया गया", days: "ऑफ़िस के दिन",
  dayBuckets: { "1-2": "हफ़्ते में 1–2 दिन", "3": "हफ़्ते में 3 दिन", "4+": "हफ़्ते में 4+ दिन" }, per: { hour: "घंटा", month: "महीना", year: "साल" },
};
const COPY: Record<string, FilterCopy> = { en, pt, es, fr, de, it, hi };

export const worldFilterCopy = (locale: string) => COPY[locale] ?? en;


export const OFFICE_DAY_BUCKETS = ["1-2", "3", "4+"] as const;
export type OfficeDayBucket = (typeof OFFICE_DAY_BUCKETS)[number];

/** "$120,000–$150,000 / year", "£19 / hour" in the page's number style. */
export function formatWorldSalary(min: number | null, max: number | null, currency: string | null, period: string | null, locale: string): string | null {
  if (min === null || !currency || !period) return null;
  const c = worldFilterCopy(locale);
  const nf = (n: number) => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency, maximumFractionDigits: n % 1 ? 2 : 0 });
  const fmt = (n: number) => {
    try {
      return nf(n).format(n);
    } catch {
      return `${currency} ${n}`;
    }
  };
  // One currency sign per range ("160 000 - 200 000 US$", "$160,000 – $200,000"), as each language writes it (Onda 1).
  const fmtRange = (a: number, b: number) => {
    try {
      return nf(a % 1 || b % 1 ? 0.5 : 0).formatRange(a, b);
    } catch {
      return `${fmt(a)}–${fmt(b)}`;
    }
  };
  const range = max !== null && max !== min ? fmtRange(min, max) : fmt(min);
  return `${range} / ${c.per[period] ?? period}`;
}
