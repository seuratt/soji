import { feedLocale, getFeedJobs, toFeedItem, payText } from "@/lib/feed";
import { rssResponse } from "@/lib/rss";
import { SITE_URL } from "@/lib/site";
import { countFeedRequest } from "@/lib/feed-hit";

export const dynamic = "force-dynamic";

/** RSS of open roles, newest first. `?lang=pt`, `?category=healthcare-medicine`, `?limit=50`. */
export async function GET(request: Request) {
  void countFeedRequest(request, "jobs.xml");
  const { searchParams } = new URL(request.url);
  const locale = feedLocale(searchParams.get("lang"));
  const category = searchParams.get("category");
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 50, 1), 200);
  let jobs = await getFeedJobs(locale);
  if (category) jobs = jobs.filter((j) => j.categories.includes(category));
  jobs = [...jobs].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  return rssResponse({
    title: "SOJI: open remote jobs",
    link: SITE_URL,
    self: `${SITE_URL}/feed/jobs.xml${request.url.includes("?") ? request.url.slice(request.url.indexOf("?")) : ""}`,
    description: "Open remote and freelance expert jobs paid by the hour. Updated daily.",
    language: locale,
    items: jobs.map((j) => {
      const f = toFeedItem(j, locale);
      return { id: f.id, url: f.url, title: `${f.title} (${f.platform})`, summary: `${f.summary} ${payText(f)} · ${f.location}`.trim(), date: j.createdAt };
    }),
  });
}
