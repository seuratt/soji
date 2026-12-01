import { wdb, worldEnabled } from "@/lib/world/db";
import type { SponsorRecord } from "@/lib/app/visa-status";
import { normalizeCompany, type RegisterId } from "./registers";

/**
 * APP-553 · Register entries for a list of companies (one indexed `IN` read on (nameNorm, country), at most 600 names), the
 * newest period per register. Keyed by the normalised name. An empty table, a world database that is off or down → an
 * empty map (the visa state then comes from the ad only).
 */
export async function sponsorRecords(companies: string[]): Promise<Map<string, SponsorRecord[]>> {
  const out = new Map<string, SponsorRecord[]>();
  const names = [...new Set(companies.map(normalizeCompany).filter(Boolean))].slice(0, 600);
  if (!names.length || !worldEnabled()) return out;
  try {
    const rows = await wdb().companyVisaSponsor.findMany({ where: { nameNorm: { in: names } }, select: { register: true, country: true, nameNorm: true, period: true, count: true }, take: 5000 });
    const newest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) {
      const k = `${r.nameNorm}|${r.register}`;
      const cur = newest.get(k);
      if (!cur || r.period > cur.period) newest.set(k, r);
    }
    for (const r of newest.values()) {
      const list = out.get(r.nameNorm) ?? [];
      list.push({ register: r.register as RegisterId, country: r.country, date: r.period, count: r.count });
      out.set(r.nameNorm, list);
    }
  } catch (e) {
    console.error("[visa-sponsors]", e instanceof Error ? e.message.slice(0, 120) : "error");
  }
  return out;
}
