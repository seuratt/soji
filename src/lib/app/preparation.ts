import { countryCode, describeLocation } from "@/lib/location";
import { getLanguageFacet } from "@/lib/job-facets";
import { canApply, reviewedRules } from "./eligibility";

export function entrySlug(value: unknown) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,190}$/.test(value)
    ? value
    : null;
}

/**
 * A job reference arriving from a link or stored at sign-up. The public site passes Worldwide roles as `world-<slug>`
 * (hyphen) while the App addresses them as `world:<slug>`, and Tech roles as `tech:<slug>`; a plain SOJI slug is kept.
 * Funnel audit 2026-12-11: without this a Worldwide role opened from the site said "this role does not exist".
 */
export function entryJobRef(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const world = /^world-([a-z0-9][a-z0-9-]{0,184})$/.exec(value);
  if (world) return `world:${world[1]}`;
  if (/^(tech|world):[a-z0-9][a-z0-9-]{0,184}$/.test(value)) return value;
  return entrySlug(value);
}

export { rulesSchema } from "./eligibility";
export const OUTLIER = {
  location: "https://outlier.ai/legal/flexible-working-guidelines",
  payment: "https://outlier.ai/faq",
  checkedAt: "2026-11-20",
};
export type Check = "ok" | "check" | "no";
type Profile = {
  country: string | null;
  workAuth: unknown;
  languages: unknown;
  paymentMethods: unknown;
};
export type PreparationJob = {
  company: string;
  location: string;
  remote: boolean;
  meta: unknown;
  languages: string[];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
};
const list = (v: unknown) => (Array.isArray(v) ? v : []);
export function checkPreparation(job: PreparationJob, p: Profile | null) {
  const r = reviewedRules(job.meta);
  const country = p?.country?.toUpperCase();
  const loc = describeLocation(
    job.location.replace(
      /^(?:residents? (?:in|of)|residentes (?:em|de|en))\s+/i,
      "",
    ),
    job.remote,
    "en",
  );
  const allowed =
    r?.residence ??
    loc.countries.map(countryCode).filter((c): c is string => !!c);
  const countryCheck = (countries?: string[]): Check =>
    !country || !countries
      ? "check"
      : countries.includes(country)
        ? "ok"
        : "no";
  const residence: Check = !country
    ? "check"
    : r?.excluded.includes(country)
      ? "no"
      : allowed.length
        ? countryCheck(allowed)
        : loc.worldwide && job.location.trim()
          ? "ok"
          : "check";
  // An unreviewed listing can contain a separate permit requirement in its body.
  const authorization: Check =
    r?.authorization === undefined
      ? "check"
      : r.authorization === null
        ? "ok"
        : list(p?.workAuth).some(
              (a) =>
                a?.country === r.authorization &&
                /^(authorized|citizen|permanent resident|work permit|autorizado|cidadão)$/i.test(
                  a.status ?? "",
                ),
            )
          ? "ok"
          : "check";
  const required =
    r?.languages ??
    job.languages
      .map((x) => getLanguageFacet(x)?.code)
      .filter((v): v is string => !!v);
  const language: Check = required.every((code) =>
    list(p?.languages).some((l) => l?.code === code),
  )
    ? "ok"
    : "check";
  const pilot = /^outlier(?: ai)?$/i.test(job.company.trim());
  // The location policy alone does not establish enrolment in this project.
  const signup: Check = countryCheck(r?.signupCountries);
  // A globally advertised payout method alone does not confirm availability for a specific project.
  const payment: Check = countryCheck(r?.payoutCountries);
  const checks = { residence, authorization, language, signup, payment };
  // One rule for every screen (audit 2026-11-25 C1): the checks above are the detail shown here; the status comes from canApply.
  const status: Check = canApply(job, p ?? { country: null, workAuth: [], languages: [] }).status;
  const rate = {
    min: job.salaryMin,
    max: job.salaryMax,
    currency: job.salaryCurrency,
    origin:
      job.salaryMin == null && job.salaryMax == null
        ? "unknown"
        : (r?.rateOrigin ?? "unknown"),
    date: r?.checkedAt ?? null,
    source: r?.source ?? null,
  };
  return {
    status,
    checks,
    required,
    allowed,
    permit: r?.authorization,
    rate,
    pilot,
    source: r?.source,
    date: r?.checkedAt,
  };
}
