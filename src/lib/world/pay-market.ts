import { MIN_N, type PayStat } from "@/lib/pay-index";
import { wdb } from "./db";
import { readSnapshot } from "./queries";
import { worldOnVps } from "./store";
import { COUNTRY_CURRENCY } from "./salary";

/**
 * "Pay against the market" for Worldwide roles (QA D2 F-3, lead decision 2026-11-29). A role with pay read from its posting
 * (SEO-23) is compared with the median of open Worldwide roles that are truly comparable: same area, same pay period, same
 * currency, in the same country, or else in the same region; at least MIN_N such roles. Anything less is not shown.
 * All medians come from one read of the open priced rows, kept 10 minutes, never from a query per page view.
 */
export type MarketRow = { area: string; country: string; regions: string; salaryPeriod: string | null; salaryCurrency: string | null; salaryMin: number | null; salaryMax: number | null };
export type MarketPlace = { kind: "country"; code: string } | { kind: "region"; code: string };
export type WorldMarket = { stat: PayStat; place: MarketPlace };
export type Markets = Map<string, PayStat>;

function percentile(sorted: number[], p: number) {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function stat(ranges: { low: number; high: number }[]): PayStat {
  const mids = ranges.map((r) => (r.low + r.high) / 2).sort((a, b) => a - b);
  const highs = ranges.map((r) => r.high).sort((a, b) => a - b);
  return {
    n: ranges.length,
    median: percentile(mids, 0.5),
    p25: percentile(mids, 0.25),
    p75: percentile(mids, 0.75),
    top: percentile(highs, 0.9),
    lowest: Math.min(...ranges.map((r) => r.low)),
    highest: highs[highs.length - 1],
  };
}

const key = (area: string, period: string, currency: string, place: string) => `${area}|${period}|${currency}|${place}`;
/**
 * Pay in another country's currency (a US range on a Canadian role) describes another market: it neither builds nor gets a
 * comparison (QA final F-13). Countries without a known currency keep every row.
 */
const foreignPay = (r: Pick<MarketRow, "country" | "salaryCurrency">) => !!r.country && !!COUNTRY_CURRENCY[r.country] && r.salaryCurrency !== COUNTRY_CURRENCY[r.country];
/** Regions of a row, without "worldwide" (a remote role open everywhere is no local market). */
const regionsOf = (r: string) => r.split(",").filter((x) => x && x !== "WW");

/** Medians per (area, period, currency, country) and per (area, period, currency, region), only for groups of MIN_N or more. */
export function buildMarkets(rows: MarketRow[]): Markets {
  const groups = new Map<string, { low: number; high: number }[]>();
  const add = (k: string, v: { low: number; high: number }) => {
    const list = groups.get(k);
    if (list) list.push(v);
    else groups.set(k, [v]);
  };
  for (const r of rows) {
    // "other" is the classifier's leftover bucket, not an area: nothing in it is comparable.
    if (r.area === "other" || !r.salaryPeriod || !r.salaryCurrency || r.salaryMin === null || foreignPay(r)) continue;
    const v = { low: r.salaryMin, high: r.salaryMax ?? r.salaryMin };
    if (r.country) add(key(r.area, r.salaryPeriod, r.salaryCurrency, `C:${r.country}`), v);
    for (const reg of regionsOf(r.regions)) add(key(r.area, r.salaryPeriod, r.salaryCurrency, `R:${reg}`), v);
  }
  const out: Markets = new Map();
  for (const [k, list] of groups) if (list.length >= MIN_N) out.set(k, stat(list));
  return out;
}

/** The comparable market of one role: its country first, then its regions; null when none has MIN_N roles. */
export function pickMarket(markets: Markets, role: MarketRow): WorldMarket | null {
  if (role.area === "other" || !role.salaryPeriod || !role.salaryCurrency || role.salaryMin === null || foreignPay(role)) return null;
  const at = (place: string) => markets.get(key(role.area, role.salaryPeriod!, role.salaryCurrency!, place));
  if (role.country) {
    const s = at(`C:${role.country}`);
    if (s) return { stat: s, place: { kind: "country", code: role.country } };
  }
  for (const reg of regionsOf(role.regions)) {
    const s = at(`R:${reg}`);
    if (s) return { stat: s, place: { kind: "region", code: reg } };
  }
  return null;
}

let cache: { at: number; v: Markets; asOf: Date } | null = null;
let inflight: Promise<{ markets: Markets; asOf: Date }> | null = null;

/** The open priced rows grouped into markets (one read of every priced row; the VPS snapshot script runs this). */
export async function computeWorldPayMarkets(): Promise<Markets> {
  const rows = await wdb().worldJob.findMany({
    where: { closedAt: null, salaryMin: { not: null } },
    select: { area: true, country: true, regions: true, salaryPeriod: true, salaryCurrency: true, salaryMin: true, salaryMax: true },
  });
  return buildMarkets(rows);
}

/** Snapshot form of the markets (scripts/world-snapshots.ts writes it as `snap:payMarkets`). */
export type MarketsSnapshot = { asOf: string; entries: [string, PayStat][] };
export const marketsSnapshot = (m: Markets): MarketsSnapshot => ({ asOf: new Date().toISOString(), entries: [...m.entries()] });

let snapSeen: MarketsSnapshot | null = null;
let snapValue: { markets: Markets; asOf: Date } = { markets: new Map(), asOf: new Date(0) };

/** One read of the open priced rows at a time, however many requests ask at once (QA final F-15). */
function rebuild() {
  inflight ??= computeWorldPayMarkets()
    .then((v) => {
      cache = { at: Date.now(), v, asOf: new Date() };
      return { markets: cache.v, asOf: cache.asOf };
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/**
 * All Worldwide markets. Older than 10 minutes, the last result is still served while one rebuild runs in the background
 * (stale-while-revalidate), so a role page never waits for the read once the markets exist. The world-jobs cron warms them
 * (warmWorldPayMarkets), so normally no page request pays for the first build either.
 */
export async function worldPayMarkets(): Promise<{ markets: Markets; asOf: Date }> {
  // On the VPS store the read of every priced row is far too big for a page process (2026-12-01): only the snapshot is read.
  if (worldOnVps()) {
    const snap = await readSnapshot<MarketsSnapshot | null>("payMarkets", null);
    if (snap && snap !== snapSeen) { snapSeen = snap; snapValue = { markets: new Map(snap.entries), asOf: new Date(snap.asOf) }; }
    return snapValue;
  }
  if (cache) {
    if (Date.now() - cache.at >= 600_000) void rebuild().catch(() => {});
    return { markets: cache.v, asOf: cache.asOf };
  }
  return rebuild();
}

/** Builds the markets now (from the cron, off the request path). */
export const warmWorldPayMarkets = () => (worldOnVps() ? Promise.resolve(false) : rebuild().then(() => true).catch(() => false));
