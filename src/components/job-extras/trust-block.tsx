import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/**
 * "Can I trust this?" (SEO-12). Only facts SOJI holds with a date: for an AI platform, its open roles on SOJI, how many accept
 * any country and when one was last checked (platform-facts), plus the pay cadence the listing itself states; for a Tech or
 * Worldwide role, where the posting was read and when. Payment method and interview format are not shown: SOJI has no dated,
 * sourced record of them yet (see QUESTIONS.md, SEO-12).
 */
type AiTrust = {
  kind: "ai";
  platform: string;
  facts: { roles: number; worldwide: number; lastChecked: string | null };
  /** Localised cadence label from the listing (jobFacts.cadence), when the listing states one. */
  cadence: string | null;
  review: { slug: string } | null;
  hub: string | null;
};
type CareersTrust = { kind: "careers"; company: string; ats: string; checked: string };

export async function TrustBlock({ locale, data }: { locale: string; data: AiTrust | CareersTrust }) {
  const t = await getTranslations({ locale, namespace: "jobExtras" });
  if (data.kind === "careers") {
    return (
      <section className="mt-6 rounded-2xl border border-line p-5" aria-labelledby="trust-block">
        <h2 id="trust-block" className="text-sm font-semibold text-text">{t("trustTitleCompany")}</h2>
        <p className="mt-2 text-sm text-text-muted">{t("trustCareers", { company: data.company, ats: data.ats, date: data.checked })}</p>
        <p className="mt-3 text-sm">
          <Link href="/tools/scam-check" className="font-medium text-accent-strong hover:underline">{t("trustScam")} →</Link>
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
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {data.review && (
          <li><Link href={`/blog/${data.review.slug}`} className="font-medium text-accent-strong hover:underline">{t("trustReview", { platform: data.platform })} →</Link></li>
        )}
        {data.hub && (
          <li><Link href={data.hub} className="font-medium text-accent-strong hover:underline">{t("trustHub", { platform: data.platform })} →</Link></li>
        )}
        <li><Link href="/tools/scam-check" className="font-medium text-accent-strong hover:underline">{t("trustScam")} →</Link></li>
      </ul>
    </section>
  );
}
