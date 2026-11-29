import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { MIN_N, usd } from "@/lib/pay-index";
import { parsePair, payAnswer, type CompareSide, type CompareT } from "@/lib/compare";
import { getCompareData } from "@/lib/compare-data";
import { processLabels } from "@/lib/platform-page";
import { type ProcessT } from "@/lib/platform-process";
import { listFormat } from "@/lib/job-extras/extras";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl, pageAlternates } from "@/lib/seo";
import { formatDate } from "@/lib/utils";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; pair: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, pair } = await params;
  const parsed = parsePair(pair);
  if (!parsed) return {};
  const t = await getTranslations({ locale, namespace: "compare" });
  const [a, b] = parsed.platforms.map((p) => p.name);
  return {
    title: t("title", { a, b }),
    description: t("metaDescription", { a, b }),
    alternates: pageAlternates(locale, `compare/${parsed.canonical}`),
  };
}

/** /compare/{a}-vs-{b} (SEO-20): which pays more today, side-by-side facts, FAQ; the reversed pair 308s to the canonical one. */
export default async function ComparePage({ params }: { params: Params }) {
  const { locale, pair } = await params;
  setRequestLocale(locale);
  const parsed = parsePair(pair);
  if (!parsed) notFound();
  if (pair !== parsed.canonical) permanentRedirect(localizedPath(locale, `compare/${parsed.canonical}`));
  const data = await getCompareData(parsed.canonical, locale);
  if (!data) notFound();

  const [t, tp, tl] = await Promise.all([getTranslations("compare"), getTranslations("platformProcess"), getTranslations("platforms")]);
  const tc = t as unknown as CompareT;
  const or = listFormat(locale, "disjunction");
  const date = formatDate(data.lastUpdated ?? new Date(), locale);
  const sides = data.sides.map((s) => ({ ...s, labels: processLabels(s.process, tp as unknown as ProcessT, or) }));
  const [A, B] = sides;
  const side = (s: (typeof sides)[number]): CompareSide => ({ name: s.platform.name, listed: s.vs.listed, roles: s.vs.roles, median: s.vs.median, n: s.vs.n });
  const pay = payAnswer(side(A), side(B), date, tc);
  const roles = t("roles", { a: A.platform.name, ra: A.vs.roles, b: B.platform.name, rb: B.vs.roles });
  const answer = [pay, roles, t("close")].join(" ");

  const cell = (s: (typeof sides)[number], key: string): string => {
    const notListed = !s.vs.listed;
    switch (key) {
      case "roles":
        return notListed ? `0 · ${t("notListed")}` : String(s.vs.roles);
      case "median":
        return s.vs.median !== null && s.vs.n >= MIN_N ? `${usd(s.vs.median)}/h (n=${s.vs.n})` : t("notEnough");
      case "worldwide":
        return notListed ? "—" : String(s.vs.worldwide);
      case "countries":
        return s.countries.length ? s.countries.map((c) => c.name).join(", ") : "—";
      case "pays":
        return s.labels.methods ?? t("notFound");
      case "cadence":
        return s.labels.cadence ?? t("notFound");
      default:
        return s.labels.interview ?? t("notFound");
    }
  };
  const tableRows: [string, string][] = [
    ["roles", t("rowRoles")],
    ["median", t("rowMedian")],
    ["worldwide", t("rowWorldwide")],
    ["countries", t("rowCountries")],
    ["pays", t("rowPays")],
    ["cadence", t("rowCadence")],
    ["screening", t("rowScreening")],
  ];

  const payLine = (s: (typeof sides)[number]) =>
    s.labels.methods ? t("payLine", { name: s.platform.name, methods: s.labels.methods, cadence: s.labels.cadence ? ` (${s.labels.cadence})` : "" }) : t("unsourced", { name: s.platform.name });
  const faq: { q: string; a: string }[] = [
    { q: t("qPay", { a: A.platform.name, b: B.platform.name }), a: pay },
    { q: t("qRoles", { a: A.platform.name, b: B.platform.name }), a: roles },
  ];
  if (A.labels.methods || B.labels.methods) faq.push({ q: t("qPays", { a: A.platform.name, b: B.platform.name }), a: `${payLine(A)} ${payLine(B)}` });
  if (A.labels.interview || B.labels.interview) {
    faq.push({
      q: t("qScreen", { a: A.platform.name, b: B.platform.name }),
      a: sides.map((s) => (s.labels.interview ? t("screenLine", { name: s.platform.name, interview: s.labels.interview }) : t("unsourced", { name: s.platform.name }))).join(" "),
    });
  }

  const url = localizedUrl(locale, `compare/${parsed.canonical}`);
  const title = t("title", { a: A.platform.name, b: B.platform.name });
  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: tl("h1"), url: localizedUrl(locale, "platforms") },
      { name: title, url },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <Link href="/platforms" className="text-sm font-medium text-text-muted hover:text-text">
        ← {tl("h1")}
      </Link>
      <div className="mt-6 max-w-3xl">
        <h1 className="font-display text-3xl font-semibold leading-tight text-text sm:text-4xl">{title}</h1>
        <p className="mt-5 text-lg font-medium leading-relaxed text-text">{answer}</p>
      </div>

      <section className="mt-12" aria-labelledby="compare-table">
        <h2 id="compare-table" className="font-display text-2xl font-semibold text-text">{t("tableTitle")}</h2>
        <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full table-fixed text-left text-sm">
            <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
              <tr>
                <th className="w-[34%] px-3 py-3 font-semibold" />
                {sides.map((s) => (
                  <th key={s.platform.id} className="break-words px-3 py-3 text-sm font-semibold normal-case tracking-normal">
                    <Link href={`/platforms/${s.platform.id}`} className="text-accent-strong hover:underline">{s.platform.name}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRows.map(([key, label]) => (
                <tr key={key} className="border-t border-line">
                  <th scope="row" className="px-3 py-3 text-left font-medium text-text-muted">{label}</th>
                  {sides.map((s) => (
                    <td key={s.platform.id} className="px-3 py-3 text-text">{cell(s, key)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-3xl text-xs text-text-muted">{t("sourcesNote")}</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {sides.map((s) => (
            <li key={s.platform.id}>
              <Link href={`/platforms/${s.platform.id}`} className="font-medium text-accent-strong hover:underline">{t("dataPage", { name: s.platform.name })} →</Link>
            </li>
          ))}
          {data.guides.map((g) => (
            <li key={g.slug}>
              <Link href={`/blog/${g.slug}`} className="font-medium text-accent-strong hover:underline">{t("guideLink", { title: g.translation?.title ?? g.slug })} →</Link>
            </li>
          ))}
        </ul>
      </section>

      {data.moved?.translation?.content && (
        <section className="mt-16 max-w-3xl" aria-labelledby="compare-guide">
          <h2 id="compare-guide" className="font-display text-2xl font-semibold text-text">{t("guideTitle", { title: data.moved.translation.title })}</h2>
          <div className="prose-article mt-6">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.moved.translation.content}</ReactMarkdown>
          </div>
        </section>
      )}

      <section className="mt-16 max-w-3xl" aria-labelledby="compare-faq">
        <h2 id="compare-faq" className="font-display text-2xl font-semibold text-text">{t("faqTitle")}</h2>
        <dl className="mt-6 space-y-5">
          {faq.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold text-text">{f.q}</dt>
              <dd className="mt-1.5 leading-relaxed text-text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Container>
  );
}
