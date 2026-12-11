import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { proMarkdown } from "@/lib/pro/pro-markdown";
import { countFeedRequest } from "@/lib/feed-hit";

/** /{locale}/pro.md: the SOJI Pro landing as Markdown in that language (English lives at /pro.md). */
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale) || locale === routing.defaultLocale) return new Response("Not found", { status: 404 });
  void countFeedRequest(request, "pro.md");
  return new Response(await proMarkdown(locale), {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
