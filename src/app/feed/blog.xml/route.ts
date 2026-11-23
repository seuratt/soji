import { getPublishedArticles } from "@/lib/articles";
import { feedLocale } from "@/lib/feed";
import { rssResponse } from "@/lib/rss";
import { localizedUrl } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { countFeedRequest } from "@/lib/feed-hit";

export const dynamic = "force-dynamic";

/** RSS of the guides, newest first. `?lang=pt`. */
export async function GET(request: Request) {
  void countFeedRequest(request, "blog.xml");
  const { searchParams } = new URL(request.url);
  const locale = feedLocale(searchParams.get("lang"));
  const articles = (await getPublishedArticles(locale)).slice(0, 50);
  return rssResponse({
    title: "SOJI: guides",
    link: localizedUrl(locale, "blog"),
    self: `${SITE_URL}/feed/blog.xml${locale === "en" ? "" : `?lang=${locale}`}`,
    description: "Practical guides on remote freelance work: platforms, pay and applying.",
    language: locale,
    items: articles.map((a) => ({
      id: a.slug,
      url: localizedUrl(locale, `blog/${a.slug}`),
      title: a.translation?.title ?? a.slug,
      summary: a.translation?.excerpt ?? "",
      date: a.publishedAt,
    })),
  });
}
