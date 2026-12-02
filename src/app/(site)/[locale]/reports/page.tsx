import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { listPayReports } from "@/lib/pay-report";
import { monthLabel } from "@/lib/report-format";
import { indexAlternates } from "@/lib/seo";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "payReport" });
  const finals = (await listPayReports()).filter((r) => !r.preview);
  return {
    title: t("indexMetaTitle"),
    description: t("indexIntro"),
    alternates: indexAlternates(locale, "reports", finals.length > 0),
    // An index without a single final edition would be an empty page.
    robots: finals.length ? undefined : { index: false, follow: true },
  };
}

export default async function ReportsIndexPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("payReport");
  const reports = await listPayReports();
  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">{t("eyebrow")}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-4xl">{t("indexTitle")}</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-muted">{t("indexIntro")}</p>
        {reports.length === 0 ? (
          <p className="mt-10 text-text-muted">{t("indexEmpty")}</p>
        ) : (
          <ul className="mt-10 space-y-3">
            {reports.map((r) => (
              <li key={r.month} className="border-t border-line pt-3">
                <Link href={`/reports/ai-training-pay/${r.month}`} className="font-display text-lg font-semibold text-text hover:text-accent-strong hover:underline">
                  {t("title", { month: monthLabel(r.month, locale) })}
                </Link>
                {r.preview && <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-strong">{t("previewLabel")}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Container>
  );
}
