import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check, ChevronDown, FileText, ShieldCheck } from "lucide-react";
import { Container } from "@/components/container";
import { CvReviewForm, OpenWizardButton, SkipWizardButton } from "@/components/cv-review-form";
import { type UploadLabels } from "@/components/cv-flow-upload";
import { CvFlowIntro, type IntroLabels } from "@/components/cv-flow-intro";
import { CvLandingPreview } from "@/components/cv-landing-preview";
import { flowV2For } from "@/lib/cv/paid";
import { CvPageView } from "@/components/cv-page-view";
import { ScoreRing } from "@/components/score-ring";
import { Link } from "@/i18n/navigation";
import { getCvSettings } from "@/lib/cv/settings";
import { formatEur, parsePricing } from "@/lib/cv/pricing";
import { cvAlternates, cvSocial } from "@/lib/cv/seo";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import type { CvStructure } from "@/lib/cv/structure";
import { prisma } from "@/lib/prisma";
import { getSiteNumbers } from "@/lib/site-numbers";
import { isTargetField } from "@/lib/cv/constants";
import { breadcrumbJsonLd, jsonLdString, localizedUrl } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { getAppSettings } from "@/lib/app/settings";

const UPDATED = "2026-11-02";
export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;
type Search = Promise<{ src?: string; field?: string; job?: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cv" });
  return { title: t("meta.title"), description: t("meta.description"), ...cvAlternates(locale, "cv-review"), ...cvSocial(locale, "cv-review", t("meta.title"), t("meta.description"), t("meta.ogTag")) };
}

// Five quality components add up to 75/100. Remote/AI fit is independent.
const QUALITY = [["format", 17, 20], ["structure", 16, 20], ["contact", 8, 10], ["impact", 22, 35], ["language", 12, 15]] as const;
// Entirely fictional: the same supplied facts drive the before/after and the document preview.
const DEMO_CV: CvStructure = {
  name: "Alex Morgan", headline: "Finance Operations", confidence: "high",
  contact: { email: "alex@example.com", phone: "", location: "", links: [] },
  summary: "Finance operations specialist with experience checking invoices against purchase orders and clarifying discrepancies with suppliers.",
  experience: [{ title: "Finance Operations", company: "Example Company", start: "2022", end: "2025", bullets: ["Checked around 80 invoices a week against purchase orders and clarified discrepancies with suppliers."] }],
  education: [], skills: ["Invoice checking", "Purchase orders", "Supplier communication"], languages: [],
};

export default async function CvReviewPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { locale } = await params;
  const { src = "", field = "", job = "" } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("cv");
  const l = await getTranslations("cv.landing3");
  const settings = await getCvSettings();
  // Public CV Studio (Pedro 2026-12-14): with `cv_studio_public` on, every CTA opens the free editor and CV Rebuild is not sold.
  const studio = (await getAppSettings().catch(() => null))?.cvStudioPublic === true;
  const flowV2 = !studio && (await flowV2For(settings));
  const jobRow = /^[a-z0-9-]{1,191}$/.test(job)
    ? await prisma.job.findFirst({ where: { slug: job, active: true }, select: { slug: true, translations: { select: { locale: true, title: true } } } })
    : null;
  const jobTitle = jobRow ? (jobRow.translations.find((x) => x.locale === locale) ?? jobRow.translations.find((x) => x.locale === "en") ?? jobRow.translations[0])?.title : null;
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const countries = COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, locale));
  const cleanSrc = src.toLowerCase().replace(/[^a-z0-9._:/-]/g, "").slice(0, 80);
  // Onda 2: the AI roles of the one daily summary (site-numbers.ts), the same figure as the home's "AI jobs" door.
  const openJobs = (await getSiteNumbers().catch(() => null))?.ai ?? 0;
  const studioFaq = studio ? (l.raw("studio.faq") as Record<string, [string, string]>) : {};
  const allQa = (l.raw("faq") as [string, string][]).map(([q, a], i) => studioFaq[String(i)] ?? [q, flowV2 && i === 0 ? l("paidNoticeV2") : flowV2 && i === 3 ? l("deliveryV2") : a]);
  const how = l.raw(studio ? "studio.how" : flowV2 ? "howV2" : "how") as [string, string][];
  const sl = (k: string, fallback: string) => (studio ? l(`studio.${k}`) : fallback);
  const editorHref = `${locale === "en" ? "" : `/${locale}`}/cv-review/editor`;
  const studioCta = (placement: string) => (
    <a href={`${editorHref}?src=cv-review-${placement}`} className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-6 text-base font-semibold text-white shadow-sm transition hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">{l("studio.cta")}</a>
  );
  const pageUrl = localizedUrl(locale, "cv-review");
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: locale, mainEntity: allQa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  const pageLd = { "@context": "https://schema.org", "@type": "WebPage", "@id": `${pageUrl}#webpage`, name: t("meta.title"), url: pageUrl, inLanguage: locale, dateModified: UPDATED, isPartOf: { "@type": "WebSite", name: "SOJI", url: SITE_URL }, breadcrumb: { "@id": `${pageUrl}#breadcrumb` }, mainEntity: { "@id": `${pageUrl}#service` } };
  // The public page describes the service; paid offers/prices belong to the final choice in the workflow.
  const serviceLd = { "@context": "https://schema.org", "@type": "Service", "@id": `${pageUrl}#service`, inLanguage: locale, name: t("meta.title"), description: t("meta.description"), url: pageUrl, serviceType: studio ? "Free CV editor and checker" : "CV review and optional rebuild", provider: { "@id": `${SITE_URL}/#organization` } };
  const crumbs = { "@id": `${pageUrl}#breadcrumb`, ...breadcrumbJsonLd([{ name: "SOJI", url: localizedUrl(locale, "") }, { name: t("badge"), url: pageUrl }]) };
  const ctaLabel = l("cta");
  const textLink = "font-medium text-accent-strong underline underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent";

  return (
    <Container className="cv-review-landing py-10 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([pageLd, serviceLd, faqLd, crumbs]) }} />
      <CvPageView src={cleanSrc} />
      <div id="top" className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div>
          <span className="inline-flex rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-strong">{t("badge")}</span>
          <h1 className="font-display mt-4 text-4xl font-semibold leading-[1.12] text-text sm:text-5xl">{l("h1")}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-text">{sl("sub", l("sub"))}</p>
          <div className="mt-6">
            {studio ? studioCta("hero") : flowV2 ? <>
              <OpenWizardButton label={ctaLabel} placement="hero" />
              <SkipWizardButton label={l("skip")} />
              <CvFlowIntro enabled={settings.enabled} locale={locale} src={cleanSrc} countries={countries} labels={t.raw("flow.intro") as IntroLabels} upload={{
                ...(t.raw("flow.upload") as Omit<UploadLabels, "phasesTitle" | "phasesProgress" | "phases" | "phaseError" | "errors">),
                phasesTitle: t("flow.phases.title"), phasesProgress: t("flow.phases.progress"), phases: t.raw("flow.phases.items") as [string, string][], phaseError: t("flow.phases.error"), errors: { ...(t.raw("errors") as Record<string, string>), generic: t("flow.phases.error") },
              }} />
            </> : <CvReviewForm enabled={settings.enabled} job={jobRow && jobTitle ? { slug: jobRow.slug, title: jobTitle } : null} countries={countries} src={cleanSrc} defaultField={isTargetField(field) ? field : ""} />}
          </div>
          {studio && <p className="mt-3 text-sm text-text-muted">{l("studio.trust")}</p>}
          {flowV2 && <p className="mt-3 text-sm text-text-muted">{l("trust")}<br />{l("price", { price: formatEur(parsePricing(settings.pricingRaw).tier1.standard, locale) })}</p>}
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-text-muted">{studio ? l("studio.notice") : l(flowV2 ? "paidNoticeV2" : "paidNotice")}</p>
        </div>

        <figure className="min-w-0 rounded-3xl bg-surface p-5 ring-1 ring-line sm:p-6">
          <figcaption className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-text">{l("exampleTitle")}</span>
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-strong">{l("exampleLabel")}</span>
          </figcaption>
          <div className="mt-5 flex items-center gap-4">
            <div className="relative shrink-0"><ScoreRing score={75} size={72} /><span className="font-display absolute inset-0 flex items-center justify-center text-2xl font-semibold text-text">75</span></div>
            <div><h2 className="text-lg font-semibold text-text">{l("quality")}</h2><p className="mt-1 text-sm text-text-muted">{l("heroProblem")}</p></div>
          </div>
          <div className="mt-5 space-y-3 border-y border-line py-4 text-sm leading-relaxed">
            <div><p className="font-medium text-text-muted">{l("before")}</p><blockquote className="mt-1 text-text">{l("issueText")}</blockquote></div>
            <div><p className="font-medium text-accent-strong">{l("heroImprovement")}</p><blockquote className="mt-1 text-text">{l("afterText")}</blockquote></div>
          </div>
          <a href="#diagnosis-example" className={`mt-2 inline-flex min-h-11 items-center text-sm ${textLink}`}>{l("exampleLink")}</a>
        </figure>
      </div>

      <section className="mt-16 lg:mt-24" aria-labelledby="how-title">
        <h2 id="how-title" className="font-display text-3xl font-semibold text-text">{l("howTitle")}</h2>
        <ol className="mt-7 grid gap-6 sm:grid-cols-3">{how.map(([title, body], i) => <li key={title} className="rounded-2xl bg-surface p-5"><span className="grid size-10 place-items-center rounded-xl bg-accent-soft font-semibold text-accent-strong" aria-hidden>{i + 1}</span><h3 className="mt-4 text-lg font-semibold text-text">{title}</h3><p className="mt-2 text-base leading-relaxed text-text-muted">{body}</p></li>)}</ol>
        <div className="mt-6">{studio ? studioCta("after_how") : <OpenWizardButton label={ctaLabel} placement="after_how" />}</div>
      </section>

      <section id="diagnosis-example" className="mt-16 scroll-mt-24 lg:mt-28" aria-labelledby="diagnosis-title">
        <h2 id="diagnosis-title" className="font-display text-3xl font-semibold text-text">{l("freeTitle")}</h2>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-text-muted">{l("freeBody")}</p>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl bg-surface p-5 sm:p-6">
            <h3 className="flex items-center justify-between gap-3 text-lg font-semibold text-text"><span>{l("quality")}</span><span className="tabular-nums">75/100</span></h3>
            <p className="mt-2 text-xs text-text-muted">{l("exampleLabel")}</p>
            <ul className="mt-6 space-y-4">
              {QUALITY.map(([key, value, max]) => <li key={key}>
                <div className="flex justify-between gap-3 text-sm"><span className="text-text">{t(`result.categories.${key}`)}</span><span className="shrink-0 tabular-nums text-text-muted">{value}/{max}</span></div>
                <div className="mt-1.5 h-1.5 rounded-full bg-line" aria-hidden><div className="h-full rounded-full bg-accent" style={{ width: `${value / max * 100}%` }} /></div>
              </li>)}
            </ul>
            <p className="mt-6 text-sm leading-relaxed text-text-muted">{l("scoreLimit")}</p>
            <Link href="/cv-review/method" className={`mt-2 inline-flex min-h-11 items-center text-sm ${textLink}`}>{l("methodLink")}</Link>
          </div>
          <div>
            <div className="rounded-3xl border border-line p-5 sm:p-6">
              <h3 className="flex items-center justify-between gap-3 text-lg font-semibold text-text"><span>{l("fit")}</span><span className="shrink-0 tabular-nums">68/100</span></h3>
              <p className="mt-3 text-sm leading-relaxed text-text-muted">{l("fitHint")}</p>
            </div>
            <ul className="mt-6 space-y-4">{(l.raw("freeItems") as string[]).map((item) => <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-text"><Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden /><span>{item}</span></li>)}</ul>
          </div>
        </div>
      </section>

      <section className="mt-16 lg:mt-28" aria-labelledby="rewrite-title">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-accent-strong"><FileText className="size-4" aria-hidden />{sl("rewriteBadge", l("rewriteBadge"))}</span>
        <h2 id="rewrite-title" className="font-display mt-3 max-w-2xl text-3xl font-semibold text-text">{sl("rewriteTitle", l("rewriteTitle"))}</h2>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-text">{sl("rewriteBody", l("rewriteBody"))}</p>
        <div className="mt-6 rounded-3xl bg-surface p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{l("exampleLabel")}</p>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div><h3 className="font-semibold text-text-muted">{l("before")}</h3><blockquote className="mt-2 text-base leading-relaxed text-text">{l("issueText")}</blockquote></div>
            <div className="border-t border-line pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0"><h3 className="font-semibold text-accent-strong">{l("after")}</h3><blockquote className="mt-2 text-base leading-relaxed text-text">{l("afterText")}</blockquote></div>
          </div>
          <div className="mt-6 border-t border-line pt-5"><h3 className="text-sm font-semibold text-text">{l("contextTitle")}</h3><p className="mt-2 text-sm leading-relaxed text-text-muted">{l("context")}</p></div>
          <p className="mt-3 text-sm leading-relaxed text-text-muted">{l("change")}</p>
        </div>
        <figure className="mx-auto mt-8 w-full max-w-2xl"><CvLandingPreview doc={DEMO_CV} /><figcaption className="mt-3 text-sm text-text-muted">{l("preview")} · {l("exampleLabel")}</figcaption></figure>
        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-text-muted">{studio ? l("studio.delivery") : l(flowV2 ? "deliveryV2" : "delivery")}</p>
      </section>

      <section className="mt-16 rounded-3xl bg-surface p-5 sm:p-8 lg:mt-28" aria-labelledby="jobs-title">
        <h2 id="jobs-title" className="font-display max-w-2xl text-3xl font-semibold text-text">{l("jobsTitle")}</h2>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-text">{l("jobsBody")}</p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-text-muted">{l("jobsLimit")}</p>
        {openJobs > 0 && <p className="mt-3 max-w-3xl text-sm text-text-muted">{l("jobsLive", { n: openJobs })}</p>}
        <Link href="/jobs" className={`mt-4 inline-flex min-h-11 items-center ${textLink}`}>{l("jobsLink")}</Link>
      </section>

      <section className="mt-16 grid gap-8 lg:mt-28 lg:grid-cols-2" aria-labelledby="trust-title">
        <div><h2 id="trust-title" className="font-display text-2xl font-semibold text-text">{l("trustTitle")}</h2><p className="mt-4 text-base leading-relaxed text-text-muted">{l("operator")}</p><a href="mailto:info@sojistudio.com" className={`mt-2 inline-flex min-h-11 items-center ${textLink}`}>info@sojistudio.com</a><div><Link href="/about" className={`inline-flex min-h-11 items-center text-sm ${textLink}`}>{l("aboutLink")}</Link></div></div>
        <div className="rounded-2xl border border-line p-6"><ShieldCheck className="size-6 text-accent-strong" aria-hidden /><h3 className="mt-3 text-lg font-semibold text-text">{l("dataTitle")}</h3><p className="mt-3 text-base leading-relaxed text-text-muted">{l("dataBody")}</p><Link href="/privacy" className={`mt-3 inline-flex min-h-11 items-center text-sm ${textLink}`}>{l("privacyLink")}</Link></div>
      </section>

      <section className="mt-16 max-w-3xl lg:mt-28" aria-labelledby="faq-title">
        <h2 id="faq-title" className="font-display text-3xl font-semibold text-text">{l("faqTitle")}</h2>
        <div className="mt-6 divide-y divide-line border-y border-line">{allQa.map(([q, a]) => <details key={q} className="group py-1"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 marker:hidden focus-visible:outline-2 focus-visible:outline-accent"><h3 className="text-base font-medium text-text">{q}</h3><ChevronDown className="size-4 shrink-0 text-text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden /></summary><p className="pb-3 text-base leading-relaxed text-text-muted">{a}</p></details>)}</div>
      </section>
      <section className="mt-16 rounded-3xl bg-surface p-6 sm:p-10 lg:mt-24" aria-labelledby="final-title"><h2 id="final-title" className="font-display text-3xl font-semibold text-text">{sl("finalTitle", l("finalTitle"))}</h2><p className="mt-3 text-base text-text">{sl("finalBody", l("finalBody"))}</p><div className="mt-6">{studio ? studioCta("final") : <OpenWizardButton label={ctaLabel} placement="final" />}</div></section>
      <p className="mt-10 max-w-3xl text-xs leading-relaxed text-text-muted">{t("updated", { date: new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(UPDATED)) })} · {t("disclosure")} <Link href="/privacy" className="underline hover:text-text">{t("legalLinks.privacy")}</Link>{" · "}<Link href="/terms" className="underline hover:text-text">{t("legalLinks.terms")}</Link>{" · "}<Link href="/cv-review/method" className="underline hover:text-text">{t("legalLinks.method")}</Link></p>
    </Container>
  );
}
