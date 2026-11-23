import { prisma } from "@/lib/prisma";
import { DEFAULT_FETCHERS } from "./sources";
import { WORKPLACES, type MarketJob } from "./types";
import { countJobs, type MarketSnapshot } from "./snapshot-core";

export { countsFor, countJobs, type MarketSnapshot } from "./snapshot-core";

const KEY = "cv_market_snapshot";
/** Fetches every source (this takes minutes) and stores the counts. Called from the cron route, never from a page. */
export async function buildSnapshot(): Promise<MarketSnapshot> {
  const all = await Promise.all(DEFAULT_FETCHERS.map((f) => f.fetch({ types: [...WORKPLACES] }).catch(() => [] as MarketJob[])));
  const seen = new Set<string>();
  const jobs = all.flat().filter((j) => !seen.has(j.id) && !!seen.add(j.id));
  const snap = countJobs(jobs);
  await prisma.appSetting.upsert({ where: { key: KEY }, update: { value: JSON.stringify(snap) }, create: { key: KEY, value: JSON.stringify(snap) } });
  return snap;
}

export async function getSnapshot(): Promise<MarketSnapshot | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } }).catch(() => null);
  if (!row) return null;
  try {
    const s = JSON.parse(row.value) as MarketSnapshot;
    return s && typeof s === "object" && s.byCountry ? s : null;
  } catch {
    return null;
  }
}

