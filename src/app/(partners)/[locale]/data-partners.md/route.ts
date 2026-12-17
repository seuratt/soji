import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { dataPartnersMarkdown } from "@/lib/data-partners/markdown";

/** /{locale}/data-partners.md: the Data Partners page as Markdown in that language (English lives at /data-partners.md). */
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale) || locale === routing.defaultLocale) return new Response("Not found", { status: 404 });
  return new Response(dataPartnersMarkdown(locale), {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
