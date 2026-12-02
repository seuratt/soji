import { wdb, worldEnabled } from "@/lib/world/db";
import type { SponsorRecord } from "@/lib/app/visa-status";
import { matchKey, normalizeCompany, sameEmployer, type RegisterId } from "./registers";

/** Register entries of one company for one role (the role's city decides one-word names, registers.ts `sameEmployer`). */
export type SponsorLookup = (company: string, city?: string | null) => SponsorRecord[];
export const NO_SPONSORS: SponsorLookup = () => [];

/**
 * APP-553 · Active register entries for a list of companies, newest period per register: indexed `IN` reads on
 * (nameNorm, country) in chunks of 500 names (QA M10: no silent cut). An empty table, a world database that is off or
 * down → no entries (the visa state then comes from the ad only).
 */
export async function sponsorRecords(companies: string[]): Promise<SponsorLookup> {
  const names = [...new Set(companies.map(normalizeCompany).filter(Boolean))];
  if (!names.length || !worldEnabled()) return NO_SPONSORS;
  const byName = new Map<string, { register: string; country: string; period: string; count: number | null; city: string | null }[]>();
  try {
    for (let i = 0; i < names.length; i += 500) {
      const rows = await wdb().companyVisaSponsor.findMany({ where: { nameNorm: { in: names.slice(i, i + 500) }, active: true }, select: { register: true, country: true, nameNorm: true, period: true, count: true, city: true } });
      for (const r of rows) byName.set(r.nameNorm, [...(byName.get(r.nameNorm) ?? []), r]);
    }
  } catch (e) {
    console.error("[visa-sponsors]", e instanceof Error ? e.message.slice(0, 120) : "error");
    return NO_SPONSORS;
  }
  return (company, city) => {
    const key = matchKey(company);
    if (!key) return [];
    const newest = new Map<string, SponsorRecord>();
    for (const r of byName.get(key.name) ?? []) {
      if (!sameEmployer(key, r.city, city)) continue;
      const cur = newest.get(r.register);
      if (!cur || r.period > cur.date) newest.set(r.register, { register: r.register as RegisterId, country: r.country, date: r.period, count: r.count });
    }
    return [...newest.values()];
  };
}
