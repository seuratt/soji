import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { toolsCopy } from "@/lib/tools/copy";
import { pageAlternates, socialImages } from "@/lib/seo";
import { ToolPage } from "@/components/tools/tool-page";
import { PayoutTool } from "@/components/tools/tools";
import { PAYOUT_CURRENCIES, wiseLive } from "@/lib/tools/payout";

// The live Wise fee is cached for 6 hours.
export const revalidate = 21600;

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = toolsCopy(locale).payout;
  const social = socialImages(c.title, c.eyebrow);
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    alternates: pageAlternates(locale, "tools/payout-compare"),
    openGraph: { title: c.metaTitle, description: c.metaDescription, ...social.openGraph },
    twitter: { card: "summary_large_image", title: c.metaTitle, ...social.twitter },
  };
}

export default async function PayoutComparePage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = toolsCopy(locale);
  const c = t.payout;
  const wise = Object.fromEntries(await Promise.all(PAYOUT_CURRENCIES.map(async (cur) => [cur, await wiseLive(cur)] as const)));
  return (
    <ToolPage locale={locale} t={t} path="/tools/payout-compare" eyebrow={c.eyebrow} title={c.title} titleSerif={c.titleSerif} intro={c.intro}>
      <PayoutTool c={c} locale={locale} wise={wise} />
    </ToolPage>
  );
}
