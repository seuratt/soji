import { COUNTRY_FACETS, countryName, eligibility } from "@/lib/job-facets";
import { platformOf } from "@/lib/pay-index";
import { countryCode } from "@/lib/location";

/**
 * Facts per platform for the /platforms hub (traffic plan P5 #16): open roles open to any country, the countries named
 * most often, and when SOJI last checked one of its roles. Only from SOJI's own listings.
 */
type FactJob = { company: string; location: string; remote: boolean; verifiedAt: Date | null };

export function platformFacts(jobs: FactJob[], company: string, locale: string, top = 3) {
  const mine = jobs.filter((j) => platformOf(j.company) === company);
  let worldwide = 0;
  const count = new Map<string, number>();
  let last: Date | null = null;
  for (const j of mine) {
    const e = eligibility(j);
    if (e.worldwide) worldwide++;
    else for (const c of e.countries) count.set(c, (count.get(c) ?? 0) + 1);
    if (j.verifiedAt && (!last || j.verifiedAt > last)) last = j.verifiedAt;
  }
  const label = (name: string) => {
    // Every country in the page language, not only the curated hub markets ("Austria" → "Áustria").
    const iso = COUNTRY_FACETS.find((f) => f.name === name)?.iso ?? countryCode(name);
    return iso ? countryName(iso, locale) : name;
  };
  const countries = [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map(([name, n]) => ({ name: label(name), n }));
  return { roles: mine.length, worldwide, countries, lastChecked: last };
}
