import { JOB_CATEGORIES, getCategory, pick } from "./job-taxonomy";
import { COUNTRY_FACETS, countryName, eligibility, getCountryFacet } from "./job-facets";

/** Minimum hourly pay a subscriber can ask for (matches the /jobs/pay/<band> pages). */
export const ALERT_PAY_OPTIONS = [25, 50, 75, 100] as const;

export type AlertPrefs = {
  /** Category slugs; empty = every field. */
  fields: string[];
  /** Minimum hourly pay (lowest end of the range); null = any pay. */
  minPay: number | null;
  /** Country facet slug; null = no country filter. */
  country: string | null;
};

/** Snaps an hourly rate down to the closest alert threshold (25/50/75/100); null when it is below the lowest one. */
export function snapMinPay(rate: number | null | undefined): number | null {
  if (!rate || !Number.isFinite(rate)) return null;
  const fits = ALERT_PAY_OPTIONS.filter((o) => o <= rate);
  return fits.length ? fits[fits.length - 1] : null;
}

export const NO_PREFS: AlertPrefs = { fields: [], minPay: null, country: null };

type Stored = { fields?: string | null; minPay?: number | null; country?: string | null };

/** Reads preferences from a subscriber row, dropping anything that is no longer valid. */
export function prefsFromRow(row: Stored): AlertPrefs {
  const fields = (row.fields ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => !!getCategory(s));
  const minPay = (ALERT_PAY_OPTIONS as readonly number[]).includes(row.minPay ?? -1) ? (row.minPay as number) : null;
  const country = row.country && getCountryFacet(row.country) ? row.country : null;
  return { fields: [...new Set(fields)], minPay, country };
}

/** Parses the preference form; unknown values are ignored rather than trusted. */
export function prefsFromForm(formData: FormData): AlertPrefs {
  const fields = formData.getAll("fields").map(String);
  const pay = Number(formData.get("minPay"));
  const country = String(formData.get("country") ?? "");
  return prefsFromRow({
    fields: fields.join(","),
    minPay: Number.isFinite(pay) && pay > 0 ? pay : null,
    country: country || null,
  });
}

export function prefsToRow(p: AlertPrefs) {
  return {
    fields: p.fields.length ? p.fields.join(",") : null,
    minPay: p.minPay,
    country: p.country,
  };
}

export const hasPrefs = (p: AlertPrefs) => p.fields.length > 0 || p.minPay !== null || p.country !== null;

type MatchJob = {
  categories: string[];
  salaryMin: number | null;
  salaryMax: number | null;
  location: string;
  remote: boolean;
};

/** Does a role fit the subscriber's alert? Same rules as the field, pay and country pages on the site. */
export function matchesPrefs(job: MatchJob, prefs: AlertPrefs) {
  if (prefs.fields.length > 0 && !job.categories.some((c) => prefs.fields.includes(c))) return false;
  if (prefs.minPay !== null && (job.salaryMin ?? job.salaryMax ?? 0) < prefs.minPay) return false;
  if (prefs.country) {
    const country = getCountryFacet(prefs.country);
    if (!country) return true;
    const e = eligibility(job);
    if (e.onsite) return false;
    if (!(e.worldwide || e.countries.includes(country.name))) return false;
  }
  return true;
}

/**
 * How widely a role is open, for readers who did not pick a country: 0 worldwide, 1 several countries (or a region),
 * 2 one country, 3 on-site. Lower first, so a reader in Lagos or São Paulo sees roles they can apply to before US-only ones.
 */
export function reachGroup(job: Pick<MatchJob, "location" | "remote">): number {
  const e = eligibility(job);
  if (e.onsite) return 3;
  if (e.worldwide) return 0;
  return e.countries.length > 1 ? 1 : 2;
}

/** Stable sort by reach group: the existing order (highest pay first) is kept inside each group. */
export function orderByReach<T>(list: T[], get: (t: T) => Pick<MatchJob, "location" | "remote">): T[] {
  return list
    .map((t, i) => ({ t, i, g: reachGroup(get(t)) }))
    .sort((a, b) => a.g - b.g || a.i - b.i)
    .map((x) => x.t);
}

/** Short human label of the alert, e.g. "Legal & Law, Finance & Accounting · $50+/h · Portugal". */
export function alertSummary(prefs: AlertPrefs, locale: string) {
  const parts: string[] = [];
  if (prefs.fields.length > 0) {
    const names = prefs.fields.map((slug) => getCategory(slug)).filter((c) => !!c).map((c) => pick(c!.name, locale));
    parts.push(names.length > 3 ? `${names.slice(0, 3).join(", ")} +${names.length - 3}` : names.join(", "));
  }
  if (prefs.minPay !== null) parts.push(`$${prefs.minPay}+/h`);
  if (prefs.country) {
    const c = getCountryFacet(prefs.country);
    if (c) parts.push(countryName(c.iso, locale));
  }
  return parts.join(" · ");
}

export const ALERT_FIELD_OPTIONS = JOB_CATEGORIES.map((c) => ({ slug: c.slug, name: c.name }));
export const ALERT_COUNTRY_OPTIONS = COUNTRY_FACETS.map((c) => ({ slug: c.slug, iso: c.iso }));

/** The country facet a role is limited to, when it names exactly one known country (otherwise null = no country filter). */
export function singleCountrySlug(job: { location: string; remote: boolean }): string | null {
  const e = eligibility(job);
  if (e.onsite || e.worldwide || e.countries.length !== 1) return null;
  const facet = COUNTRY_FACETS.find((c) => c.name === e.countries[0]);
  return facet?.slug ?? null;
}
