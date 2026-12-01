import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { MIN_N, usd } from "@/lib/pay-index";
import type { CompareSideData } from "@/lib/compare-data";

export type LabelledSide = CompareSideData & { labels: { methods?: string; cadence?: string; interview?: string } };

/**
 * Side-by-side table of 2–3 platforms, shared by the comparison pages (SEO-20) and the compare-platforms tool (SEO-29):
 * open roles, median pay (or "not enough data" below MIN_N), open to any country, countries, how it pays, how often, screening.
 */
export async function CompareTable({ locale, sides }: { locale: string; sides: LabelledSide[] }) {
  const t = await getTranslations({ locale, namespace: "compare" });
  const cell = (s: LabelledSide, key: string): string => {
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
  const rows: [string, string][] = [
    ["roles", t("rowRoles")],
    ["median", t("rowMedian")],
    ["worldwide", t("rowWorldwide")],
    ["countries", t("rowCountries")],
    ["pays", t("rowPays")],
    ["cadence", t("rowCadence")],
    ["screening", t("rowScreening")],
  ];
  return (
    <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
      {/* Three columns on a phone: smaller type and hyphenation instead of words split in the middle. */}
      <table className={`w-full table-fixed text-left ${sides.length > 2 ? "text-xs sm:text-sm" : "text-sm"}`}>
        <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
          <tr>
            <th className={`${sides.length > 2 ? "w-[28%]" : "w-[34%]"} px-3 py-3 font-semibold`} />
            {sides.map((s) => (
              <th key={s.platform.id} className="break-words px-3 py-3 text-sm font-semibold normal-case tracking-normal">
                <Link href={`/platforms/${s.platform.id}`} className="text-accent-strong hover:underline">{s.platform.name}</Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, label]) => (
            <tr key={key} className="border-t border-line">
              <th scope="row" className="px-3 py-3 text-left font-medium text-text-muted">{label}</th>
              {sides.map((s) => (
                <td key={s.platform.id} className="hyphens-auto break-words px-3 py-3 text-text">{cell(s, key)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
