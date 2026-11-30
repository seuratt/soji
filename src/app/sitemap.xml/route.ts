import { getSitemapEntries } from "@/lib/sitemap-data";
import { groupEntries, renderIndex } from "@/lib/sitemap-groups";
import { worldEnabled } from "@/lib/world/db";
import { worldSitemapFiles } from "@/lib/world/queries";

export const dynamic = "force-dynamic";

/** The sitemap index. The same address as before, so Search Console and robots.txt keep working; the URLs now live in one sitemap per kind of page and language. */
export async function GET() {
  const groups = groupEntries(await getSitemapEntries());
  // Worldwide Jobs (Pedro, 2026-11-27: every role indexable): its own files; the site's sitemap still answers if that database is down.
  const worldFiles = worldEnabled() ? await worldSitemapFiles().catch(() => 0) : 0;
  return new Response(renderIndex(groups, undefined, Array.from({ length: worldFiles }, (_, i) => `world-${i + 1}`)), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
