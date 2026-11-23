import { getActiveJobs } from "./jobs";
import { toFeedItem, type FeedItem } from "./feed";
import { getPayIndex } from "./pay-index";
import { countFeedRequest } from "./feed-hit";
import type { McpDeps, PayIndexData, PayStatData } from "./mcp";

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

const stat = (s: { n: number; median: number; p25: number; p75: number; top: number; lowest: number; highest: number }): PayStatData => ({
  roles: s.n,
  medianPerHour: Math.round(s.median),
  typicalRangePerHour: [Math.round(s.p25), Math.round(s.p75)],
  top10PercentPerHour: Math.round(s.top),
  lowestPerHour: s.lowest,
  highestPerHour: s.highest,
});

/** The tools read the same sources as the public feeds, kept for a minute so a burst of calls does not hit the database each time. */
export const realMcpDeps: McpDeps = {
  getItems: (lang) => cached<FeedItem[]>(`items:${lang}`, async () => (await getActiveJobs(lang)).map((j) => toFeedItem(j, lang))),
  getPayIndex: () =>
    cached<PayIndexData>("pay", async () => {
      const { overall, fields, platforms, lastUpdated } = await getPayIndex("en");
      return {
        updatedAt: (lastUpdated ?? new Date()).toISOString(),
        method: "Median of the midpoint of each listed hourly USD range, one role per application link; groups need at least 5 roles.",
        overall: overall ? stat(overall) : null,
        byField: fields.map((f) => ({ field: f.category.name.en, slug: f.category.slug, ...stat(f.stat) })),
        byPlatform: platforms.map((p) => ({ platform: p.name, ...stat(p.stat) })),
      };
    }),
  countCall: (request) => void countFeedRequest(request, "mcp"),
};
