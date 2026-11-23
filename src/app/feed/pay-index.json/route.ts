import { getPayIndex, usd } from "@/lib/pay-index";
import { SITE_URL } from "@/lib/site";
import { countFeedRequest } from "@/lib/feed-hit";

export const dynamic = "force-dynamic";

/** The SOJI Pay Index as data: hourly USD pay by field and platform, with sample sizes. */
export async function GET(request: Request) {
  void countFeedRequest(request, "pay-index.json");
  const { overall, fields, platforms, levels, lastUpdated } = await getPayIndex("en");
  const stat = (s: NonNullable<typeof overall>) => ({
    roles: s.n,
    medianPerHour: Math.round(s.median),
    typicalRangePerHour: [Math.round(s.p25), Math.round(s.p75)],
    top10PercentPerHour: Math.round(s.top),
    lowestPerHour: s.lowest,
    highestPerHour: s.highest,
  });
  const body = {
    schemaVersion: 1,
    source: `${SITE_URL}/pay-index`,
    license: "CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/): free to use with attribution to SOJI (hiring.sojistudio.com/pay-index). More at hiring.sojistudio.com/open-data.",
    method: "Median of the midpoint of each listed hourly USD range, one role per application link; groups need at least 5 roles.",
    currency: "USD",
    period: "hour",
    updatedAt: (lastUpdated ?? new Date()).toISOString(),
    overall: overall ? stat(overall) : null,
    byField: fields.map((f) => ({ field: f.category.name.en, slug: f.category.slug, ...stat(f.stat) })),
    byPlatform: platforms.map((p) => ({ platform: p.name, ...stat(p.stat) })),
    rolesPayingAtLeast: levels.map((l) => ({ perHour: usd(l.level), roles: l.count })),
  };
  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
