import { getFeedJobs, toFeedItem } from "@/lib/feed";
import { aggregatorSource, aggregatorXml } from "@/lib/aggregator-feed";
import { countFeedRequest } from "@/lib/feed-hit";

export const dynamic = "force-dynamic";

/**
 * Every open role for job aggregators, in English (Indeed-style XML). `?source=jooble|talent|careerjet|jobrapido|adzuna`
 * sets the utm_source of the links so the visit counter measures each aggregator. Not submitted anywhere without Pedro.
 */
export async function GET(request: Request) {
  void countFeedRequest(request, "aggregators.xml");
  const source = aggregatorSource(new URL(request.url).searchParams.get("source"));
  const jobs = (await getFeedJobs("en")).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return new Response(aggregatorXml(jobs.map((j) => toFeedItem(j, "en")), source), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
