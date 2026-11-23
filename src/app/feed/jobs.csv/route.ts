import { feedLocale, getFeedJobs, toFeedItem } from "@/lib/feed";
import { jobsToCsv } from "@/lib/open-data";
import { countFeedRequest } from "@/lib/feed-hit";

// Built at request time (needs the DB); cached at the edge for an hour.
export const dynamic = "force-dynamic";

/** Open data: every open role as one CSV table (facts only, no descriptions). CC BY 4.0, cite SOJI. See /open-data. */
export async function GET(request: Request) {
  void countFeedRequest(request, "jobs.csv");
  const { searchParams } = new URL(request.url);
  const locale = feedLocale(searchParams.get("lang"));
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 2000, 1), 2000);
  const jobs = (await getFeedJobs(locale)).slice(0, limit);
  return new Response(jobsToCsv(jobs.map((j) => toFeedItem(j, locale))), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'inline; filename="soji-open-roles.csv"',
      "access-control-allow-origin": "*",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
