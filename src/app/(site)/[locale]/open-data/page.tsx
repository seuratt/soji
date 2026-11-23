import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { OPEN_DATA_COLUMNS } from "@/lib/open-data";
import { SITE_URL } from "@/lib/site";
import { breadcrumbJsonLd, jsonLdString, localizedUrl, pageAlternates } from "@/lib/seo";

export const revalidate = 3600;

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "openData" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: pageAlternates(locale, "open-data"),
  };
}

const LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";

export default async function OpenDataPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("openData");
  const url = localizedUrl(locale, "open-data");
  const today = new Date().toISOString().slice(0, 10);

  const files = [
    { path: "/feed/jobs.json", what: t("fJobsJson") },
    { path: "/feed/jobs.csv", what: t("fJobsCsv") },
    { path: "/feed/jobs.xml", what: t("fJobsXml") },
    { path: "/feed/pay-index.json", what: t("fPayIndex") },
    { path: "/feed/pay-index-chart.svg", what: t("fPayChart") },
    { path: "/llms.txt", what: t("fLlms") },
    { path: "/feed/jobs/<role-slug>.md", what: t("fRoleMd"), link: false },
  ];
  const limits = [t("limit1"), t("limit2"), t("limit3"), t("limit4"), t("limit5")];

  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: t("eyebrow"), url },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: t("title"),
      description: t("metaDescription"),
      url,
      inLanguage: locale,
      isAccessibleForFree: true,
      license: LICENSE_URL,
      creator: { "@type": "Organization", name: "SOJI", url: SITE_URL },
      distribution: [
        { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE_URL}/feed/jobs.csv` },
        { "@type": "DataDownload", encodingFormat: "application/feed+json", contentUrl: `${SITE_URL}/feed/jobs.json` },
        { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE_URL}/feed/pay-index.json` },
      ],
    },
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">{t("eyebrow")}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-5xl">{t("title")}</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-text-muted">{t("intro")}</p>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-text">{t("filesTitle")}</h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-left text-sm sm:min-w-[640px]">
              <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t("colFile")}</th>
                  <th className="px-4 py-3 font-semibold">{t("colWhat")}</th>
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.path} className="border-t border-line align-top">
                    <td className="px-4 py-3 font-mono text-xs">
                      {f.link === false ? f.path : (
                        <a href={f.path} className="font-semibold text-accent-strong hover:underline">{f.path}</a>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-muted">{f.what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{t("mcpTitle")}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-muted">{t("mcpBody")}</p>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl border border-line bg-white/[0.03] p-3 text-sm text-text select-all">{`${SITE_URL}/mcp`}</pre>
          <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-text-muted">{t("mcpTools")}</h3>
          <ul className="mt-2 space-y-2 text-sm text-text-muted">
            {[
              ["search_jobs", t("mcpToolSearch")],
              ["get_job", t("mcpToolGet")],
              ["pay_stats", t("mcpToolPay")],
              ["list_filters", t("mcpToolFilters")],
            ].map(([name, what]) => (
              <li key={name}>
                <span className="font-mono text-xs text-text">{name}</span>: {what}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-text-muted">{t("mcpLimits")}</p>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{t("columnsTitle")}</h2>
          <p className="mt-2 text-sm text-text-muted">{t("columnsNote")}</p>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-left text-sm sm:min-w-[640px]">
              <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t("colName")}</th>
                  <th className="px-4 py-3 font-semibold">{t("colMeaning")}</th>
                </tr>
              </thead>
              <tbody>
                {OPEN_DATA_COLUMNS.map((c) => (
                  <tr key={c.name} className="border-t border-line align-top">
                    <td className="px-4 py-2.5 font-mono text-xs text-text">{c.name}</td>
                    <td className="px-4 py-2.5 text-text-muted">{c.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-14 rounded-2xl border border-surface-border bg-surface p-6">
          <h2 className="font-display text-xl font-semibold text-text">{t("licenseTitle")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">{t("licenseBody")}</p>
          <p className="mt-3 text-sm">
            <a href={LICENSE_URL} rel="license noopener" className="font-semibold text-accent-strong hover:underline">CC BY 4.0 →</a>
          </p>
          <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-text-muted">{t("citeAs")}</p>
          <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-xl border border-line bg-white/[0.03] p-3 text-xs text-text select-all">{`SOJI open data, accessed ${today}. ${SITE_URL}/open-data (CC BY 4.0)`}</pre>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{t("limitsTitle")}</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-text-muted">
            {limits.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-xl font-semibold text-text">{t("contactTitle")}</h2>
          <p className="mt-2 text-sm text-text-muted">{t("contactBody")}</p>
        </section>
      </div>
    </Container>
  );
}
