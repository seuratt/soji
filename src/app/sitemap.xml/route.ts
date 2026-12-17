import { getSitemapEntries } from "@/lib/sitemap-data";
import { groupEntries, renderIndex } from "@/lib/sitemap-groups";
import { worldEnabled } from "@/lib/world/db";
import { worldSitemapFiles } from "@/lib/world/queries";
import { rolePagesNoindex, worldSitemapNames } from "@/lib/role-pages-noindex";

export const dynamic = "force-dynamic";

/** The sitemap index. The same address as before, so Search Console and robots.txt keep working; the URLs now live in one sitemap per kind of page and language. */
export async function GET() {
  const groups = groupEntries(await getSitemapEntries());
  // Worldwide Jobs (Pedro, 2026-11-27: every role indexable): its own files; the site's sitemap still answers if that database is down.
  // Switch role_pages_noindex on (plan 2026-12-14, phase 1): the world-N files leave the index, and nothing reads that database here.
  const noindex = await rolePagesNoindex();
  const worldFiles = worldEnabled() && !noindex ? await worldSitemapFiles().catch(() => 0) : 0;
  // Data Partners (Pedro, 2026-12-17 SEO audit): the B2B page is indexable and listed through its own partners file.
  return new Response(renderIndex(groups, undefined, [...worldSitemapNames(worldFiles, noindex), "partners"]), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
