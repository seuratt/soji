import { getSitemapEntries } from "@/lib/sitemap-data";
import { GROUP_NAME_RE, groupEntries, renderUrlset } from "@/lib/sitemap-groups";

export const dynamic = "force-dynamic";

/** One child sitemap, e.g. /sitemaps/jobs-pt.xml: the job pages in Portuguese. */
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name: file } = await ctx.params;
  const name = file.replace(/\.xml$/, "");
  if (!GROUP_NAME_RE.test(name)) return new Response("Not found", { status: 404 });
  const entries = groupEntries(await getSitemapEntries()).get(name);
  if (!entries) return new Response("Not found", { status: 404 });
  return new Response(renderUrlset(entries), {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
