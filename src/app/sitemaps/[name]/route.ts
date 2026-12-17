import { getSitemapEntries } from "@/lib/sitemap-data";
import { GROUP_NAME_RE, WORLD_FILE_RE, groupEntries, renderUrlset } from "@/lib/sitemap-groups";
import { localizedUrl } from "@/lib/seo";
import { worldEnabled } from "@/lib/world/db";
import { worldSitemapPage } from "@/lib/world/queries";
import { rolePagesNoindex } from "@/lib/role-pages-noindex";
import { partnersSitemapEntries } from "@/lib/data-partners/sitemap";

export const dynamic = "force-dynamic";

/** One child sitemap, e.g. /sitemaps/jobs-pt.xml: the job pages in Portuguese. */
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name: file } = await ctx.params;
  const name = file.replace(/\.xml$/, "");
  const world = WORLD_FILE_RE.exec(name);
  // Switch role_pages_noindex on (plan 2026-12-14, phase 1): the world-N files are gone (404), like any unknown file.
  if (world && (await rolePagesNoindex())) return new Response("Not found", { status: 404 });
  if (world && worldEnabled()) {
    const rows = await worldSitemapPage(Number(world[1]) - 1);
    if (!rows.length) return new Response("Not found", { status: 404 });
    const entries = rows.map((r) => ({ url: localizedUrl("en", `jobs/worldwide/${r.slug}`), lastModified: r.lastSeenAt, changeFrequency: "daily" as const, priority: 0.5 }));
    return new Response(renderUrlset(entries), {
      headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  }
  // /data-partners (B2B) has its own file, never listed in the main index (brief micro1-empresas §12): submit it on its own.
  if (name === "partners") {
    return new Response(renderUrlset(partnersSitemapEntries()), {
      headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  }
  if (!GROUP_NAME_RE.test(name)) return new Response("Not found", { status: 404 });
  const entries = groupEntries(await getSitemapEntries()).get(name);
  if (!entries) return new Response("Not found", { status: 404 });
  return new Response(renderUrlset(entries), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
