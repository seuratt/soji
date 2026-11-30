import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { FactColumn } from "@/lib/platform-article-facts";

/**
 * "Live data on SOJI today" table inside platform articles (SEO wave 2): one column per platform, the same numbers as
 * /platforms and the Pay Index. No structured data on purpose.
 */
export async function LiveFacts({ locale, columns }: { locale: string; columns: FactColumn[] }) {
  if (columns.length === 0) return null;
  const t = await getTranslations({ locale, namespace: "liveFacts" });
  const tp = await getTranslations({ locale, namespace: "platforms" });

  const rows: { label: string; value: (c: FactColumn) => React.ReactNode }[] = [
    { label: tp("roles"), value: (c) => c.roles },
    {
      label: tp("median"),
      value: (c) => (
        <>
          {c.median}
          {c.sample !== null && <span className="block text-xs font-normal text-text-muted">{tp("sample", { n: c.sample })}</span>}
        </>
      ),
    },
    { label: t("range"), value: (c) => c.range },
    { label: tp("worldwide"), value: (c) => c.worldwide },
    { label: tp("countries"), value: (c) => <span className="font-normal">{c.countries}</span> },
    { label: tp("lastChecked"), value: (c) => c.lastChecked },
  ];

  return (
    <section aria-labelledby="live-facts" className="mt-8 max-w-[68ch] rounded-2xl border border-surface-border bg-surface p-5">
      <h2 id="live-facts" className="text-sm font-semibold text-text">
        {t("title")}
      </h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          {columns.length > 1 && (
            <thead>
              <tr>
                <th scope="col" className="py-2 pr-3">
                  <span className="sr-only">{t("title")}</span>
                </th>
                {columns.map((c) => (
                  <th key={c.id} scope="col" className="py-2 pr-3 font-semibold text-text">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-line">
                <th scope="row" className="py-2 pr-3 align-top text-xs font-normal text-text-muted">
                  {r.label}
                  {columns.length === 1 && <span className="sr-only"> · {columns[0].name}</span>}
                </th>
                {columns.map((c) => (
                  <td key={c.id} className="py-2 pr-3 align-top font-semibold text-text">
                    {r.value(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-text-muted">{t("method")}</p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {columns.map(
          (c) =>
            c.hub && (
              <Link key={c.id} href={c.hub} className="text-sm font-semibold text-accent-strong hover:underline">
                {t("seeRoles", { platform: c.name })} →
              </Link>
            ),
        )}
        <Link href="/pay-index" className="text-sm font-semibold text-text hover:text-accent-strong">
          {t("payIndex")} →
        </Link>
      </div>
    </section>
  );
}
