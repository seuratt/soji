import type { Metadata } from "next";
import { ProCta } from "@/components/pro/pro-promo";
import { AcademyPromo } from "@/components/academy/academy-promo";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Container } from "@/components/container";
import { TextArrow } from "@/components/text-arrow";
import { AlertCapture } from "@/components/alert-capture";
import { NewsletterForm } from "@/components/newsletter-form";
import { JobCard } from "@/components/job-card";
import { ShareButtons } from "@/components/share-buttons";
import { WhatsAppShareButton } from "@/components/whatsapp-share-button";
import { jobPageTitle } from "@/lib/job-title";
import { getExperimentConfig } from "@/lib/experiments";
import { ProApplyLink } from "@/components/pro/pro-apply-link";
import { proApplyGate } from "@/lib/pro/apply-gate";
import { cleanMetaText } from "@/lib/job-meta";
import { SaveJobButton } from "@/components/save-job-button";
import { JobTrackButtons } from "@/components/app/job-track-buttons";
import { CvFitButton } from "@/components/job-match/cv-fit-modal";
import { getCvSettings } from "@/lib/cv/settings";
import { Link } from "@/i18n/navigation";
import { getJobBySlug, getRelatedJobs, isJobOpen } from "@/lib/jobs";
import { EarlyJob } from "@/components/pro/early-job";
import { getAppSettings } from "@/lib/app/settings";
import { toCardData } from "@/lib/job-collections";
import { formatDate, formatSalary } from "@/lib/utils";
import {
  absoluteUrl,
  companyWebsite,
  extractCountries,
  googleEmploymentType,
} from "@/lib/site";
import { breadcrumbJsonLd, indexAlternates, jobValidThrough, jsonLdString, localizedUrl, markdownToHtml, pageAlternates } from "@/lib/seo";
import { companySlug, getCategory, pick } from "@/lib/job-taxonomy";
import { describeLocation } from "@/lib/location";
import { guidesForJob } from "@/lib/guides";
import { verifiedOn, verifiedWhen } from "@/lib/verified";
import { singleCountrySlug } from "@/lib/alerts";
import { aiJobExtras } from "@/lib/job-extras/extras";
import { PayVsMarket } from "@/components/job-extras/pay-vs-market";
import { CanApply } from "@/components/job-extras/can-apply";
import { JobMatchSlot } from "@/components/job-match/match-slot";
import { MatchCardLink } from "@/components/job-match/match-card-link";
import { jobMatchEnabled } from "@/lib/job-match/settings";
import { matchCopy } from "@/lib/job-match/copy";
import { TrustBlock } from "@/components/job-extras/trust-block";
import { JobFaq } from "@/components/job-extras/job-faq";

// Cached for 5 minutes; publishing/archiving content purges it immediately.
export const revalidate = 300;

// Empty list: nothing is built ahead of time; each page is generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const job = await getJobBySlug(slug, locale);
  if (!job) return {};

  // A: language-neutral "Title (Platform)". B (experiment e8, traffic plan P4): remote, pay and where in the title.
  const exp = (await getExperimentConfig().catch(() => null))?.["e8-job-titles"] ?? { on: false, split: 0 };
  const place = describeLocation(job.location, job.remote, locale);
  const title = jobPageTitle(
    { slug: job.slug, title: job.translation?.title ?? job.slug, company: job.company, remote: job.remote, salaryMin: job.salaryMin, salaryMax: job.salaryMax, salaryCurrency: job.salaryCurrency, where: job.remote ? place.shortLabel : place.label },
    locale,
    exp,
  );
  // SOJI Pro early access: the page exists but stays out of the index until the job is public.
  if (job.earlyUntil) return { title, robots: { index: false, follow: true } };
  if (!isJobOpen(job)) {
    // Closed listings stay reachable for people arriving from old links/emails, but leave the index.
    return { title, robots: { index: false, follow: true }, alternates: indexAlternates(locale, `jobs/${slug}`, false) };
  }

  // SEO-06: same summary, without doubled punctuation ("own., Remote" → "own, Remote"). The title is untouched (experiment E8).
  const description = job.translation?.summary ? cleanMetaText(job.translation.summary) : undefined;
  return {
    title,
    description,
    alternates: {
      ...pageAlternates(locale, `jobs/${slug}`),
      // Plain-text version of the role for AI assistants and text readers.
      types: { "text/markdown": absoluteUrl(`/feed/jobs/${slug}.md${locale === "en" ? "" : `?lang=${locale}`}`) },
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: localizedUrl(locale, `jobs/${slug}`),
      images: [{ url: absoluteUrl(`/og/job/${slug}`), width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [absoluteUrl(`/og/job/${slug}`)] },
  };
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const job = await getJobBySlug(slug, locale);
  if (!job) notFound();

  if (job.earlyUntil && isJobOpen(job)) {
    const { earlyDays } = await getAppSettings();
    return <EarlyJob locale={locale} title={job.translation?.title ?? job.slug} company={job.company} publicAt={job.earlyUntil} days={earlyDays} />;
  }

  if (!isJobOpen(job)) {
    const tc = await getTranslations({ locale, namespace: "closedJob" });
    const similar = await getRelatedJobs(job.slug, job.company, locale, 6, job.categories);
    const field = job.categories[0] ? getCategory(job.categories[0]) : undefined;
    return (
      <Container className="py-14 sm:py-20">
        <Link href="/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text">
          <TextArrow dir="left" />
          {tc("browseAll")}
        </Link>
        <div className="mt-6 max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-paper-soft px-3 py-1 text-sm font-semibold text-text-muted">
            {tc("badge")}
          </span>
          <h1 className="font-display mt-4 text-3xl font-semibold leading-tight text-text sm:text-4xl">
            {job.translation?.title}
          </h1>
          <p className="mt-3 text-lg font-medium text-text">{tc("title")}</p>
          <p className="mt-2 text-text-muted">{tc("body", { company: job.company })}</p>
          <p className="mt-1 text-sm text-text-muted">
            {tc("verifiedClosed", { date: formatDate(job.verifiedAt ?? job.updatedAt, locale) })}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/jobs"
              className="rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
            >
              {tc("browseAll")}
            </Link>
            {field && (
              <Link
                href={`/jobs/category/${field.slug}`}
                className="rounded-full border border-line px-5 py-3 text-sm font-semibold text-text-muted hover:border-accent/50 hover:text-text"
              >
                {tc("seeField", { name: pick(field.name, locale) })}
              </Link>
            )}
          </div>
        </div>
        <div className="mt-10 max-w-2xl">
          <AlertCapture
            context="job-closed"
            source={job.slug}
            locale={locale}
            prefill={{ fields: field ? [field.slug] : [], country: singleCountrySlug(job) }}
            vars={{ category: field ? pick(field.name, locale) : undefined }}
          />
        </div>
        {similar.length > 0 && (
          <h2 className="font-display mt-14 text-xl font-semibold text-text sm:text-2xl">{tc("similarTitle")}</h2>
        )}
        {similar.length > 0 && (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((r) => (
              <JobCard key={r.id} job={toCardData(r)} />
            ))}
          </div>
        )}
      </Container>
    );
  }

  const t = await getTranslations("jobs");
  const related = await getRelatedJobs(job.slug, job.company, locale, 3, job.categories);
  const guides = await guidesForJob(job, locale);
  const cvEnabled = (await getCvSettings()).enabled;
  // Match card on: it replaces the separate CV check link on this page (one CV offer, not two).
  const matchOn = await jobMatchEnabled();
  const verified = verifiedWhen(job.verifiedAt, locale);
  const verifiedDate = verifiedOn(job.verifiedAt, locale);
  const tf = await getTranslations("jobFacts");
  const rawMeta = (job.meta ?? {}) as { hoursPerWeek?: unknown; payCadence?: unknown };
  const meta = {
    hoursPerWeek: typeof rawMeta.hoursPerWeek === "string" && /^\d{1,3}(-\d{1,3})?$/.test(rawMeta.hoursPerWeek) ? rawMeta.hoursPerWeek : null,
    payCadence: ["weekly", "biweekly", "monthly", "per_task"].includes(String(rawMeta.payCadence)) ? String(rawMeta.payCadence) : null,
  };
  const tv = await getTranslations("verified");
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency);

  const place = describeLocation(job.location, job.remote, locale);
  const legacyCountries = extractCountries(job.location);
  const countries = place.countries.length > 0 ? place.countries : legacyCountries;
  const path = localizedUrl(locale, `jobs/${job.slug}`);
  const primaryCategory = job.categories[0] ? getCategory(job.categories[0]) : undefined;
  const tb = await getTranslations("browse");
  const tp = await getTranslations("popup");
  // SOJI Pro popup on every "Apply" (spec POPUP_PRO_CANDIDATAR_2026-11-26); never blocks the form.
  const applyGate = await proApplyGate(locale);
  const applyJob = { ref: job.slug, title: job.translation?.title ?? job.slug };
  // Pay against the market, "can I apply?", platform trust and the job FAQ (SEO-10..13).
  const extras = await aiJobExtras({ ...job, title: job.translation?.title ?? job.slug }, locale);

  const jsonLd = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.translation?.title,
    description: markdownToHtml(job.translation?.description ?? ""),
    url: path,
    directApply: false,
    identifier: {
      "@type": "PropertyValue",
      name: job.company,
      value: job.id,
    },
    datePosted: job.createdAt.toISOString(),
    // Roles are re-checked daily and archived when they close, so an open role without a platform deadline
    // is valid for at least the next two weeks.
    validThrough: jobValidThrough(job.expiresAt),
    employmentType: googleEmploymentType(job.contractType),
    hiringOrganization: {
      "@type": "Organization",
      name: job.company,
      sameAs: companyWebsite(job.company),
      logo: job.companyLogo ? absoluteUrl(job.companyLogo) : undefined,
    },
    jobLocation: job.remote
      ? undefined
      : {
          "@type": "Place",
          address: {
            "@type": "PostalAddress",
            addressLocality: job.location,
            addressCountry: countries[0] ?? (/\b(CA|VA|DC|D\.C\.|Cali|California|Washington|San Francisco|Los Angeles|Arlington|US)\b/.test(job.location) ? "United States" : undefined),
          },
        },
    jobLocationType: job.remote ? "TELECOMMUTE" : undefined,
    // Required by Google for remote roles; "Worldwide" is the value Google already accepts for roles open anywhere
    // (the Search Console job-postings report shows these pages as job listings).
    applicantLocationRequirements: job.remote
      ? (place.worldwide || countries.length === 0 ? ["Worldwide"] : countries).map((name) => ({
          "@type": "Country",
          name,
        }))
      : undefined,
    baseSalary:
      job.salaryMin || job.salaryMax
        ? {
            "@type": "MonetaryAmount",
            currency: job.salaryCurrency,
            value: {
              "@type": "QuantitativeValue",
              minValue: job.salaryMin ?? undefined,
              maxValue: job.salaryMax ?? undefined,
              unitText: "HOUR",
            },
          }
        : undefined,
  };

  const breadcrumbs = breadcrumbJsonLd([
    { name: tb("home"), url: localizedUrl(locale) },
    { name: tb("allJobs"), url: localizedUrl(locale, "jobs") },
    ...(primaryCategory
      ? [{ name: pick(primaryCategory.name, locale), url: localizedUrl(locale, `jobs/category/${primaryCategory.slug}`) }]
      : []),
    { name: job.translation?.title ?? job.slug, url: path },
  ]);

  return (
    <Container className="pb-28 pt-14 sm:pt-20 lg:pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString([jsonLd, breadcrumbs]) }}
      />
      <Link href="/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text">
        <TextArrow dir="left" />
        {t("backToJobs")}
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/jobs/company/${companySlug(job.company)}`}
              className="inline-flex items-center rounded-full bg-paper-soft px-3 py-1 text-sm font-semibold text-text-muted hover:text-text"
            >
              {job.company}
            </Link>
            {primaryCategory && (
              <Link
                href={`/jobs/category/${primaryCategory.slug}`}
                className="inline-flex items-center rounded-full border border-line px-3 py-1 text-sm text-text-muted hover:border-accent/50 hover:text-text"
              >
                {pick(primaryCategory.name, locale)}
              </Link>
            )}
            {job.featured && (
              <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-strong">
                {t("featured")}
              </span>
            )}
            {verified && (
              <span
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-sm font-medium text-emerald-300"
                title={tv("tooltip")}
              >
                <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                {verifiedDate ? tv("labelOn", { date: verifiedDate }) : tv("label", { when: verified })}
              </span>
            )}
            {job.humanVerifiedAt && (
              <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-sm font-medium text-sky-300" title={tv("humanTooltip")}>
                <span className="size-1.5 rounded-full bg-sky-400" aria-hidden="true" />
                {tv("humanLabel", { when: verifiedWhen(job.humanVerifiedAt, locale) ?? formatDate(job.humanVerifiedAt, locale) })}
              </span>
            )}
          </div>

          <h1 className="font-display mt-4 text-3xl font-semibold leading-tight text-text sm:text-4xl">
            {job.translation?.title}
          </h1>

          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-muted">
            <span>
              <strong className="text-text">{t("location")}:</strong>{" "}
              {job.remote ? t("remote") : place.label}
            </span>
            <span>
              <strong className="text-text">{t("eligibleLocations")}:</strong>{" "}
              {job.remote ? place.label : t("onsite")}
            </span>
            <span>
              <strong className="text-text">{t("contractType")}:</strong>{" "}
              {t(`contract.${job.contractType}`)}
            </span>
            {salary && (
              <span>
                <strong className="text-text">{t("salary")}:</strong> {salary}
              </span>
            )}
            <span>
              <strong className="text-text">{t("postedOn")}:</strong>{" "}
              {formatDate(job.createdAt, locale)}
            </span>
            {job.expiresAt && (
              <span>
                <strong className="text-text">{t("expiresOn")}:</strong>{" "}
                {formatDate(job.expiresAt, locale)}
              </span>
            )}
          </div>
          <WhatsAppShareButton
            className="mt-5"
            locale={locale}
            url={path}
            title={job.translation?.title ?? job.slug}
            pay={salary}
            where={{ remote: job.remote, worldwide: place.worldwide, label: place.label }}
            content="job-page"
          />

          {/* Mobile: the aside with the apply button sits below the description, so offer it at the top as well. */}
          <ProApplyLink
            gate={applyGate}
            job={applyJob}
            href={`/jobs/${job.slug}/apply`}
            event="apply_click"
            eventParams={{ job_slug: job.slug, title: job.translation?.title ?? job.slug, company: job.company, locale, source: "top" }}
            className="mt-6 flex w-full items-center justify-center gap-1.5 rounded-full bg-accent-button px-5 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:opacity-90 lg:hidden"
          >
            {t("apply")}
            <TextArrow />
          </ProApplyLink>
          {cvEnabled && !matchOn && <div className="lg:hidden"><CvFitButton section="ai" slug={job.slug} locale={locale} src={`job:${job.slug}`.slice(0, 80)} /></div>}
          {/* "Your match with this job" (switch job_match_card, off by default: renders nothing). */}
          <JobMatchSlot section="ai" slug={job.slug} locale={locale} jobRef={applyJob.ref} gate={applyGate} apply={{ kind: "internal", href: `/jobs/${job.slug}/apply`, params: { job_slug: job.slug, title: job.translation?.title ?? job.slug, company: job.company, locale } }} />

          <div className="mt-6 grid gap-4 rounded-2xl border border-surface-border bg-surface p-5 sm:grid-cols-2">
            {salary && (
              <div>
                <p className="text-xs text-text-muted">{tf("pay")}</p>
                <p className="mt-1 text-sm font-semibold text-text">{salary}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-text-muted">{tf("who")}</p>
              <p className="mt-1 text-sm text-text">
                {!job.location.trim()
                  ? tf("notStated")
                  : place.worldwide
                    ? tf("worldwide", { date: formatDate(job.verifiedAt ?? job.createdAt, locale) })
                    : tf("openTo", { places: place.shortLabel, date: formatDate(job.verifiedAt ?? job.createdAt, locale) })}
              </p>
            </div>
            {meta.hoursPerWeek && (
              <div>
                <p className="text-xs text-text-muted">{tf("hours")}</p>
                <p className="mt-1 text-sm text-text">{tf("hoursValue", { hours: meta.hoursPerWeek })}</p>
              </div>
            )}
            {meta.payCadence && (
              <div>
                <p className="text-xs text-text-muted">{tf("paid")}</p>
                <p className="mt-1 text-sm text-text">{tf(`cadence.${meta.payCadence}`)}</p>
              </div>
            )}
            <div className={salary ? "sm:col-span-2" : ""}>
              <p className="text-xs text-text-muted">{tf("checked")}</p>
              <p className="mt-1 text-sm text-text">{verifiedDate ? `${tf("verifiedOnBody", { date: verifiedDate })}${verified ? "" : ` ${tf("verifyAgain")}`}` : tf("notVerified")}</p>
            </div>
          </div>

          <PayVsMarket locale={locale} {...extras.pay} />
          <CanApply locale={locale} section="ai" slug={job.slug} {...extras.apply} />

          <div className="prose-article mt-10">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {job.translation?.description ?? ""}
            </ReactMarkdown>
          </div>

          <TrustBlock locale={locale} data={extras.trust} />
          <JobFaq locale={locale} items={extras.faq} />

          <div className="mt-12 rounded-2xl border border-accent/30 bg-accent-soft p-6">
            <h2 className="font-display text-lg font-semibold text-text">{t("alertTitle")}</h2>
            <p className="mt-1.5 text-sm text-text-muted">{t("alertBody")}</p>
            <NewsletterForm
              placeholder={tp("placeholder")}
              button={tp("button")}
              successMessage={tp("successBody")}
              locale={locale}
              source="job_page"
              detail={job.slug}
            />
          </div>

          {/* One app CTA per page (spec SOJI Pro promo §4): the job page shows SOJI Pro; the light "tailor your CV" link under Apply stays. */}
          <div className="mt-12">
            <ProCta locale={locale} kind="job" />
          </div>

          {guides.length > 0 && (
            <div className="mt-12 rounded-2xl border border-line bg-paper-soft p-6">
              <h2 className="font-display text-lg font-semibold text-text">{t("guidesTitle")}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {guides.map((g) => (
                  <li key={g.slug}>
                    <Link href={`/blog/${g.slug}`} className="text-accent-strong hover:underline">
                      {g.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <div className="rounded-2xl border border-surface-border bg-surface p-6">
            {job.remote && !place.worldwide && (
              <p className="mb-4 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-3 text-xs leading-relaxed text-accent-strong">
                {t("openToNotice", { where: place.label })}
              </p>
            )}
            <ProApplyLink
              gate={applyGate}
              job={applyJob}
              href={`/jobs/${job.slug}/apply`}
              event="apply_click"
              eventParams={{ job_slug: job.slug, title: job.translation?.title ?? job.slug, company: job.company, locale, source: "bottom" }}
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-accent-button px-5 py-3.5 text-center text-sm font-semibold text-white transition-colors hover:opacity-90"
            >
              {t("apply")}
            <TextArrow />
            </ProApplyLink>
            {matchOn ? <MatchCardLink label={matchCopy(locale).open} locale={locale} jobRef={applyJob.ref} /> : cvEnabled && <CvFitButton section="ai" slug={job.slug} locale={locale} src={`job:${job.slug}`.slice(0, 80)} />}
            <div className="mt-4"><AcademyPromo variant="job" locale={locale} src="job" /></div>
            <div className="mt-3">
              <SaveJobButton slug={job.slug} variant="labelled" locale={locale} />
            </div>
            <JobTrackButtons slug={job.slug} locale={locale} />

            <div className="mt-6 border-t border-line pt-5">
              <h3 className="text-sm font-semibold text-text">{t("disclosureTitle")}</h3>
              <p className="mt-2 text-xs leading-relaxed text-text-muted">
                {t("disclosureBody")}
              </p>
            </div>

            <ShareButtons
              url={path}
              text={`${job.translation?.title} (${job.company})`}
              labels={{ title: t("shareTitle"), copy: t("shareCopy"), copied: t("shareCopied") }}
            />
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <div className="mt-20">
          <h2 className="font-display text-2xl font-semibold text-text">{t("related")}</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <JobCard
                key={r.id}
                job={{
                  slug: r.slug,
                  company: r.company,
                  location: r.location,
                  remote: r.remote,
                  contractType: r.contractType,
                  salaryMin: r.salaryMin,
                  salaryMax: r.salaryMax,
                  salaryCurrency: r.salaryCurrency,
                  featured: r.featured,
                  title: r.translation?.title ?? "",
                  summary: r.translation?.summary ?? "",
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Mobile sticky bar; sits above the cookie banner while it is open (--cookie-banner-h). */}
      <div
        className="fixed inset-x-0 z-40 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur-md lg:hidden"
        style={{ bottom: "var(--cookie-banner-h, 0px)" }}
      >
        <ProApplyLink
          gate={applyGate}
          job={applyJob}
          href={`/jobs/${job.slug}/apply`}
          event="apply_click"
          eventParams={{ job_slug: job.slug, title: job.translation?.title ?? job.slug, company: job.company, locale, source: "sticky" }}
          className="flex w-full items-center justify-center gap-1.5 rounded-full bg-accent-button px-5 py-3 text-center text-sm font-semibold text-white transition-colors hover:opacity-90"
        >
          {t("apply")}
            <TextArrow />
        </ProApplyLink>
      </div>
    </Container>
  );
}
