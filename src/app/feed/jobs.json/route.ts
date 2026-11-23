import { feedLocale, getFeedJobs, toFeedItem } from "@/lib/feed";
import { SITE_URL } from "@/lib/site";
import { countFeedRequest } from "@/lib/feed-hit";

// Built at request time (needs the DB); cached at the edge for an hour.
export const dynamic = "force-dynamic";

/** Public, read-only list of every open role. Free to use; cite SOJI and link to each role's `url`. */
export async function GET(request: Request) {
  void countFeedRequest(request, "jobs.json");
  const { searchParams } = new URL(request.url);
  const locale = feedLocale(searchParams.get("lang"));
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 1000, 1), 2000);
  const jobs = (await getFeedJobs(locale)).slice(0, limit);
  const body = {
    version: "https://jsonfeed.org/version/1.1",
    title: "SOJI: open remote jobs",
    home_page_url: SITE_URL,
    description:
      "Open remote and freelance expert jobs (AI training, evaluation, medicine, law, finance, engineering, writing and more) from Mercor, Micro1 and other platforms. Pay is hourly. Updated daily.",
    language: locale,
    license: "CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/): free to use with attribution to SOJI (hiring.sojistudio.com). Link to each role's url. More at hiring.sojistudio.com/open-data.",
    generatedAt: new Date().toISOString(),
    count: jobs.length,
    items: jobs.map((j) => toFeedItem(j, locale)),
  };
  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
