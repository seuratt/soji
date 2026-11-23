import { getSitemapEntries } from "@/lib/sitemap-data";
import { groupEntries, renderIndex } from "@/lib/sitemap-groups";

export const dynamic = "force-dynamic";

/** The sitemap index. The same address as before, so Search Console and robots.txt keep working; the URLs now live in one sitemap per kind of page and language. */
export async function GET() {
  const groups = groupEntries(await getSitemapEntries());
  return new Response(renderIndex(groups), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
