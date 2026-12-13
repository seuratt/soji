import { getTranslations } from "next-intl/server";
import { TextArrow } from "@/components/text-arrow";
import type { ApplyScope } from "@/lib/job-extras/apply-scope";
import type { JobSection } from "@/lib/job-extras/similar";
import { VisitorFit } from "./visitor-fit";
import { Link } from "@/i18n/navigation";
import { APPLY_COUNTRIES, CAN_APPLY_BASE } from "@/lib/can-i-apply";
import { canApplyCopy } from "@/lib/can-i-apply-copy";

/**
 * "Can I apply?" (SEO-11). The sentence about who the role is open to comes from the job's data and is part of the cached
 * page. The line for the visitor's own country and the similar roles are fetched by the browser afterwards (VisitorFit), so
 * the page itself stays the same for everyone and keeps its cache.
 */
export async function CanApply({ locale, section, slug, scope, places }: { locale: string; section: JobSection; slug: string; scope: ApplyScope; places: string[] }) {
  const t = await getTranslations({ locale, namespace: "jobExtras" });
  const sentence =
    scope.kind === "worldwide" ? t("applyWorldwide") : scope.kind === "list" && places.length ? t("applyList", { places: places.join(", ") }) : t("applyUnknown");
  return (
    <section className="mt-6 rounded-2xl border border-line p-5" aria-labelledby="can-apply">
      <h2 id="can-apply" className="text-sm font-semibold text-text">{t("applyTitle")}</h2>
      <p className="mt-2 text-sm text-text-muted">{sentence}</p>
      <CanApplyLive locale={locale} section={section} slug={slug} />
    </section>
  );
}

/** Only the personal part, for pages that already state who the role is open to (Tech & Startups, Worldwide). */
export async function CanApplyLive({ locale, section, slug }: { locale: string; section: JobSection; slug: string }) {
  const t = await getTranslations({ locale, namespace: "jobExtras" });
  const ca = canApplyCopy(locale);
  return (
    <>
    <VisitorFit
      section={section}
      slug={slug}
      locale={locale}
      copy={{
        yes: t.raw("visitorYes") as string,
        no: t.raw("visitorNo") as string,
        similar: t.raw("similarTitle") as string,
        sections: { ai: t("sectionAi"), tech: t("sectionTech"), world: t("sectionWorld") },
        countryLink: ca.jobLinkCountry("{country}"),
      }}
      countryPages={Object.fromEntries(APPLY_COUNTRIES.map((c) => [c.iso, c.slug]))}
      countryBase={CAN_APPLY_BASE}
    />
    {/* SEO-28: the "Can I apply from…?" tool, in the cached page for everyone (the visitor's own country page is linked above once known). */}
    <p className="mt-3 text-sm"><Link href={CAN_APPLY_BASE} className="font-medium text-accent-strong hover:underline">{ca.jobLink}<TextArrow className="ml-1.5" /></Link></p>
    </>
  );
}
