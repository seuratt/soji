import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ToolPage } from "@/components/tools/tool-page";
import { CountryPicker } from "@/components/tools/country-picker";
import { toolsCopy } from "@/lib/tools/copy";
import { APPLY_COUNTRIES, CAN_APPLY_BASE, canApplyPath } from "@/lib/can-i-apply";
import { canApplyCopy, countryLabel } from "@/lib/can-i-apply-copy";
import { pageAlternates, socialImages } from "@/lib/seo";

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = canApplyCopy(locale);
  const social = socialImages(t.toolTitle, t.eyebrow);
  return {
    title: t.toolTitle,
    description: t.toolMeta,
    alternates: pageAlternates(locale, CAN_APPLY_BASE.slice(1)),
    openGraph: { title: t.toolTitle, description: t.toolMeta, ...social.openGraph },
    twitter: { card: "summary_large_image", title: t.toolTitle, ...social.twitter },
  };
}

/** "Can I apply from my country?" (SEO-28): a country picker (pre-selected in the browser) and a link to every country page. */
export default async function CanApplyToolPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = canApplyCopy(locale);
  const options = APPLY_COUNTRIES.map((c) => ({ ...c, label: countryLabel(c.iso, locale) })).sort((a, b) => a.label.localeCompare(b.label, locale));
  return (
    <ToolPage locale={locale} t={toolsCopy(locale)} path={CAN_APPLY_BASE} eyebrow={t.eyebrow} title={t.toolTitle} intro={t.toolIntro}>
      <CountryPicker options={options} base={CAN_APPLY_BASE} label={t.pick} go={t.go} />
      <section className="mt-10">
        <h2 className="text-sm font-semibold text-text">{t.allCountries}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {options.map((x) => (
            <li key={x.slug}>
              <Link href={canApplyPath(x.slug)} className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text">{x.label}</Link>
            </li>
          ))}
        </ul>
      </section>
    </ToolPage>
  );
}
