import { getTranslations } from "next-intl/server";
import { TextArrow } from "@/components/text-arrow";
import { Link } from "@/i18n/navigation";
import type { ProcessRow } from "@/lib/platform-process";
import { ProcessFacts } from "@/components/platform-process-facts";

/**
 * "Can I trust this?" (SEO-12). Only facts SOJI holds with a date: for an AI platform, its open roles on SOJI, how many accept
 * any country and when one was last checked (platform-facts), plus the pay cadence the listing itself states; for a Tech or
 * Worldwide role, where the posting was read and when. Payment method, cadence and screening come from the platform's own help
 * pages (lib/platform-process.ts), each with its source and date; a fact without a source is not shown.
 */
type AiTrust = {
  kind: "ai";
  platform: string;
  process: ProcessRow[];
  facts: { roles: number; worldwide: number; lastChecked: string | null };
  /** Localised cadence label from the listing (jobFacts.cadence), when the listing states one. */
  cadence: string | null;
  review: { slug: string } | null;
  hub: string | null;
  dataPage: string | null;
};
type CareersTrust = { kind: "careers"; company: string; ats: string; checked: string };

export async function TrustBlock({ locale, data }: { locale: string; data: AiTrust | CareersTrust }) {
  const t = await getTranslations({ locale, namespace: "jobExtras" });
  const tp = await getTranslations({ locale, namespace: "platformPage" });
  if (data.kind === "careers") {
    return (
      <section className="mt-6 rounded-2xl border border-line p-5" aria-labelledby="trust-block">
        <h2 id="trust-block" className="text-sm font-semibold text-text">{t("trustTitleCompany")}</h2>
        <p className="mt-2 text-sm text-text-muted">{t("trustCareers", { company: data.company, ats: data.ats, date: data.checked })}</p>
        <p className="mt-3 text-sm">
          <Link href="/tools/scam-check" className="font-medium text-accent-strong hover:underline">{t("trustScam")}<TextArrow className="ml-1.5" /></Link>
        </p>
      </section>
    );
  }
  return (
    <section className="mt-12 rounded-2xl border border-line p-6" aria-labelledby="trust-block">
      <h2 id="trust-block" className="font-display text-lg font-semibold text-text">{t("trustTitle", { platform: data.platform })}</h2>
      <ul className="mt-3 space-y-2 text-sm text-text-muted">
        {data.facts.roles > 0 && data.facts.lastChecked && (
          <li>{t("trustLive", { platform: data.platform, roles: data.facts.roles, worldwide: data.facts.worldwide, date: data.facts.lastChecked })}</li>
        )}
        {data.cadence && <li>{t("trustCadence", { cadence: data.cadence })}</li>}
        <li>{t("trustNeverPay")}</li>
      </ul>
      <ProcessFacts locale={locale} rows={data.process} className="mt-4" />
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {data.review && (
          <li><Link href={`/blog/${data.review.slug}`} className="font-medium text-accent-strong hover:underline">{t("trustReview", { platform: data.platform })}<TextArrow className="ml-1.5" /></Link></li>
        )}
        {data.dataPage && (
          <li><Link href={data.dataPage} className="font-medium text-accent-strong hover:underline">{tp("title", { name: data.platform })}<TextArrow className="ml-1.5" /></Link></li>
        )}
        {data.hub && (
          <li><Link href={data.hub} className="font-medium text-accent-strong hover:underline">{t("trustHub", { platform: data.platform })}<TextArrow className="ml-1.5" /></Link></li>
        )}
        <li><Link href="/tools/scam-check" className="font-medium text-accent-strong hover:underline">{t("trustScam")}<TextArrow className="ml-1.5" /></Link></li>
      </ul>
    </section>
  );
}
