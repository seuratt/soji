import { getTranslations } from "next-intl/server";
import { TextArrow } from "@/components/text-arrow";
import { Link } from "@/i18n/navigation";
import { payBar, type PayComparison } from "@/lib/job-extras/pay-compare";
import { formatWorldSalary } from "@/lib/world/filter-copy";

/**
 * "Pay against the market" (SEO-10): the role's listed pay, the comparison sentence and a simple bar (market middle half,
 * its median, the role's own range). The caller passes null when there is no honest comparison, and nothing renders.
 */
export async function PayVsMarket({ locale, comparison, pay, context, scale }: {
  locale: string;
  comparison: Pick<PayComparison, "low" | "high" | "stat"> | null;
  pay: string | null;
  context: string | null;
  /** Worldwide roles: the bar is labelled in the role's own currency and period (default: hourly USD of the AI roles). */
  scale?: { currency: string; period: string };
}) {
  if (!comparison || !pay || !context) return null;
  const t = await getTranslations({ locale, namespace: "jobExtras" });
  const bar = payBar(comparison);
  return (
    <section className="mt-6 rounded-2xl border border-surface-border bg-surface p-5" aria-labelledby="pay-vs-market">
      <h2 id="pay-vs-market" className="text-sm font-semibold text-text">{t("payTitle")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-text-muted">
        <span className="font-medium text-text">{t("payRole", { pay })}</span> {context}
      </p>
      <div className="mt-4 space-y-2" aria-hidden="true">
        <div className="relative h-2 w-full rounded-full bg-line">
          <div className="absolute h-2 rounded-full bg-text-muted" style={{ left: `${bar.market.left}%`, width: `${bar.market.width}%` }} />
          <div className="absolute -top-1 h-4 w-0.5 rounded bg-text" style={{ left: `${bar.median}%` }} />
        </div>
        <div className="relative h-2 w-full rounded-full bg-line">
          <div className="absolute h-2 rounded-full bg-accent" style={{ left: `${bar.role.left}%`, width: `${bar.role.width}%` }} />
        </div>
        <div className="flex justify-between text-[11px] tabular-nums text-text-muted">
          <span>{scale ? formatWorldSalary(0, 0, scale.currency, scale.period, locale)?.split(" / ")[0] : "$0"}</span>
          <span>{scale ? formatWorldSalary(bar.scale, bar.scale, scale.currency, scale.period, locale) : `$${bar.scale}/h`}</span>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        <li className="flex items-center gap-1.5"><span className="inline-block h-2 w-4 rounded-full bg-accent" aria-hidden="true" />{t("payLegendRole")}</li>
        <li className="flex items-center gap-1.5"><span className="inline-block h-2 w-4 rounded-full bg-text-muted" aria-hidden="true" />{t("payLegendMarket")}</li>
        <li className="flex items-center gap-1.5"><span className="inline-block h-3 w-0.5 rounded bg-text" aria-hidden="true" />{t("payLegendMedian")}</li>
      </ul>
      <p className="mt-3 text-xs text-text-muted">
        {t("payNote")}{" "}
        <Link href="/pay-index" className="font-medium text-accent-strong hover:underline">{t("payLink")}<TextArrow className="ml-1.5" /></Link>
      </p>
    </section>
  );
}
