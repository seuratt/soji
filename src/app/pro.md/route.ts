import { proMarkdown } from "@/lib/pro/pro-markdown";
import { countFeedRequest } from "@/lib/feed-hit";

/** /pro.md: the SOJI Pro landing as Markdown for assistants (English; other languages at /{locale}/pro.md). */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  void countFeedRequest(request, "pro.md");
  return new Response(await proMarkdown("en"), {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
