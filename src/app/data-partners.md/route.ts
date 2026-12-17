import { dataPartnersMarkdown } from "@/lib/data-partners/markdown";

/** /data-partners.md: the B2B Data Partners page as Markdown (English; other languages at /{locale}/data-partners.md). */
export const dynamic = "force-dynamic";

export async function GET() {
  return new Response(dataPartnersMarkdown("en"), {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
