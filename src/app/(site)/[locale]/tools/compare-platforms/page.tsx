import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { CompareTable } from "@/components/compare-table";
import { Link } from "@/i18n/navigation";
import { TOOL_PLATFORMS, parseSelection } from "@/lib/compare";
import { getSidesFor } from "@/lib/compare-data";
import { processLabels } from "@/lib/platform-page";
import type { ProcessT } from "@/lib/platform-process";
import { listFormat } from "@/lib/job-extras/extras";
import { localizedPath } from "@/lib/seo";
import { toolsCopy } from "@/lib/tools/copy";

// The table depends on the query (?p=…); the layout's static params would otherwise make it a static page (DYNAMIC_SERVER_USAGE).
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ p?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "compareTool" });
  // A tool, not a landing page: the /compare/{a}-vs-{b} pages are the indexed ones (SEO-29).
  return {
    title: t("title"),
    description: t("metaDescription"),
    robots: { index: false, follow: true },
    alternates: { canonical: localizedPath(locale, "tools/compare-platforms") },
  };
}

/** /tools/compare-platforms (SEO-29): pick 2–3 platforms, see the same table as the comparison pages. */
export default async function ComparePlatformsTool({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sel = parseSelection((await searchParams).p);
  // Two platforms with their own comparison page: go there (it has the answer, FAQ and indexed URL).
  if (sel.pair) permanentRedirect(localizedPath(locale, `compare/${sel.pair}`));

  const [t, tp] = await Promise.all([getTranslations("compareTool"), getTranslations("platformProcess")]);
  const chosen = sel.ids.map((id) => TOOL_PLATFORMS.find((p) => p.id === id)!);
  const data = chosen.length >= 2 ? await getSidesFor(chosen, locale) : null;
  const or = listFormat(locale, "disjunction");
  const sides = data?.sides.map((s) => ({ ...s, labels: processLabels(s.process, tp as unknown as ProcessT, or) })) ?? [];

  return (
    <Container className="py-14 sm:py-20">
      <Link href="/tools" className="text-sm font-medium text-text-muted hover:text-text">
        ← {toolsCopy(locale).hub.eyebrow}
      </Link>
      <h1 className="font-display mt-6 text-3xl font-semibold leading-tight text-text sm:text-4xl">{t("title")}</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-text-muted">{t("intro")}</p>

      <form method="get" className="mt-8 max-w-3xl rounded-2xl border border-line p-5">
        <fieldset>
          <legend className="text-sm font-semibold text-text">{t("pick")}</legend>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TOOL_PLATFORMS.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm text-text hover:border-accent/50">
                <input type="checkbox" name="p" value={p.id} defaultChecked={sel.ids.includes(p.id)} className="size-4 accent-[var(--color-accent)]" />
                {p.name}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="mt-4 rounded-full bg-accent-button px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
          {t("submit")}
        </button>
        {sel.status === "tooFew" && <p role="status" className="mt-3 text-sm text-text-muted">{t("tooFew")}</p>}
        {sel.status === "tooMany" && <p role="status" className="mt-3 text-sm text-text-muted">{t("tooMany")}</p>}
      </form>

      {sides.length >= 2 && (
        <section className="mt-10" aria-label={t("title")}>
          <CompareTable locale={locale} sides={sides} />
          <p className="mt-3 max-w-3xl text-xs text-text-muted">{t("note")}</p>
        </section>
      )}
    </Container>
  );
}
