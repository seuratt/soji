import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { toolsCopy } from "@/lib/tools/copy";
import { pageAlternates, socialImages } from "@/lib/seo";
import { ToolPage } from "@/components/tools/tool-page";
import { VaultTool } from "@/components/tools/tools";
import { COUNTRIES } from "@/lib/tax/countries";

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = toolsCopy(locale).vault;
  const social = socialImages(c.title, c.eyebrow);
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    alternates: pageAlternates(locale, "tools/tax-set-aside"),
    openGraph: { title: c.metaTitle, description: c.metaDescription, ...social.openGraph },
    twitter: { card: "summary_large_image", title: c.metaTitle, ...social.twitter },
  };
}

const DEFAULT_COUNTRY: Record<string, string> = { en: "US", pt: "PT", es: "ES", fr: "FR", de: "DE", it: "IT", hi: "IN" };

export default async function TaxSetAsidePage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = toolsCopy(locale);
  const c = t.vault;
  const names = new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" });
  const countries = COUNTRIES.map((x) => ({ code: x.code, label: names.of(x.code) ?? x.code })).sort((a, b) => a.label.localeCompare(b.label, locale));
  return (
    <ToolPage locale={locale} t={t} path="/tools/tax-set-aside" eyebrow={c.eyebrow} title={c.title} intro={c.intro}>
      <VaultTool c={c} locale={locale} countries={countries} defaultCountry={DEFAULT_COUNTRY[locale] ?? "US"} />
      <p className="mt-6 text-sm text-text-muted">{c.inApp}</p>
    </ToolPage>
  );
}
