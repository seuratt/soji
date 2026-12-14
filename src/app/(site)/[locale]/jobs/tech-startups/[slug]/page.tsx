import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { TechApplyButton } from "@/components/tech-jobs/apply-button";
import { ApplyAppButton } from "@/components/tech-jobs/apply-app-button";
import { appJobRef, appliesViaApp, applyAppLinks, applyViaAppOn } from "@/lib/apply-via-app";
import { applyViaAppCopy } from "@/lib/apply-via-app-copy";
import { proApplyGate } from "@/lib/pro/apply-gate";
import { techRowSlug } from "@/lib/app/tech-feed";
import { formatDate } from "@/lib/utils";
import { absoluteUrl } from "@/lib/site";
import { jobValidThrough, jsonLdString, localizedPath } from "@/lib/seo";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { countryList, countryNames, descriptionHtml, getTechJob, MIN_INDEX_WORDS, summaryOf } from "@/lib/tech-jobs/queries";
import { placeOnly, toBlocks } from "@/lib/tech-jobs/text";
import { worldCopy } from "@/lib/world/copy";
import { roleMetaDescription } from "@/lib/job-meta";
import { variantList } from "@/lib/tech-jobs/clones";
import { TECH_LIST, techListPath } from "@/lib/tech-jobs/paths";
import { ATS_NAME, techCopy } from "@/lib/tech-jobs/copy";
import { careersJobExtras } from "@/lib/job-extras/extras";
import { CanApplyLive } from "@/components/job-extras/can-apply";
import { JobMatchSlot } from "@/components/job-match/match-slot";
import { TrustBlock } from "@/components/job-extras/trust-block";
import { JobFaq } from "@/components/job-extras/job-faq";
import { roleIndexable, rolePagesNoindex, roleRobots } from "@/lib/role-pages-noindex";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ limit?: string }> };

/** A short one-line paragraph without closing punctuation reads as a section title ("About the role", "Requirements:"). */
const isSubheading = (lines: string[]) => lines.length === 1 && lines[0].length <= 70 && !/[.,;!?]$/.test(lines[0]);

/** SOJI Pro, above the apply button (desktop) and right under the role header (mobile). */
function ProCard({ c, href }: { c: ReturnType<typeof techCopy>; href: string }) {
  return (
    <section className="rounded-2xl border border-accent/50 bg-gradient-to-br from-accent/25 via-accent-soft to-transparent p-5">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent-strong"><span aria-hidden>✨</span> SOJI Pro</p>
      <h2 className="mt-2 text-lg font-semibold leading-snug text-text">{c.proTitle}</h2>
      <p className="mt-2 text-sm text-text-muted">{c.proBody}</p>
      <a href={href} className="mt-4 inline-flex w-full items-center justify-center rounded-full border border-accent bg-paper/40 px-4 py-2.5 text-sm font-semibold text-text hover:bg-accent-soft">{c.proCta} →</a>
    </section>
  );
}

const prefixed = (locale: string, path: string) => `${locale === "en" ? "" : `/${locale}`}${path}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const job = await getTechJob(slug);
  if (!job) return { robots: { index: false } };
  // Role pages: English only, open, with a real description (spec §9/§15); other languages are noindex with their own canonical.
  // Switch role_pages_noindex on: every role page is noindex, follow (plan 2026-12-14, phase 1).
  const index = roleIndexable(locale === "en" && !job.closedAt && job.words >= MIN_INDEX_WORDS, await rolePagesNoindex());
  return {
    title: `${job.title} · ${job.company}`,
    // SEO-06: built from the card summary, never the raw posting ("About the Role\n\n…").
    description: roleMetaDescription({ title: job.title, company: job.company, place: placeOnly(job.location).replace(/^Global$/, ""), mode: worldCopy(locale).modes.remote, summary: summaryOf(job.description) }, locale),
    robots: roleRobots(index),
    alternates: { canonical: localizedPath(locale, `${TECH_LIST.slice(1)}/${job.slug}`) },
  };
}

export default async function TechJobPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const settings = await getTechSettings();
  if (!settings.publicOn) notFound();
  const job = await getTechJob(slug);
  if (!job) notFound();
  const c = techCopy(locale);
  const { limit } = await searchParams;

  if (job.closedAt) {
    return (
      <Container className="pb-20 pt-10">
        <h1 className="font-display text-3xl font-semibold text-text">{c.closedTitle}</h1>
        <p className="mt-3 text-text-muted">{job.title} · {job.company}</p>
        <p className="mt-2 text-text-muted">{c.closedBody}</p>
        <Link href={TECH_LIST} className="mt-6 inline-flex rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90">{c.more}</Link>
      </Container>
    );
  }

  const codes = countryList(job.countries);
  const worldwide = codes.includes("worldwide");
  const names = countryNames(codes, locale);
  const shown = names.length > 8 ? `${names.slice(0, 8).join(", ")} ${c.andMore(names.length - 8)}` : names.join(", ");
  const where = worldwide ? c.worldwide : names.length ? c.countriesSaid(shown) : c.unknownPlace;
  const variants = variantList(job.variants);
  const ats = ATS_NAME[job.source] ?? job.source;
  const goHref = `/go/tech/${job.id}?l=${locale}`;
  const page = localizedPath(locale, `${TECH_LIST.slice(1)}/${job.slug}`);
  const blocks = toBlocks(job.description);
  const apply = {
    href: goHref,
    copy: { apply: c.apply, applyNote: c.applyNote },
    gate: await proApplyGate(locale),
    job: { ref: techRowSlug(job.slug), title: job.title },
  };
  // Phase 2 (switch apply_via_app): apply through the SOJI App, no link to the employer on this page; USAJOBS keeps it.
  const appRef = appliesViaApp(await applyViaAppOn(), job.source) ? appJobRef("tech", job.slug) : null;
  const viaApp = appRef ? { section: "tech" as const, locale, copy: applyViaAppCopy(locale), links: applyAppLinks(locale, appRef) } : null;

  // Who posted it and the job FAQ (SEO-12/13); the visitor's own country is answered in the browser (SEO-11).
  const extras = await careersJobExtras({ ...job, ats }, locale);

  // No JobPosting while the switch role_pages_noindex is on (plan 2026-12-14, phase 1).
  const noindex = await rolePagesNoindex();
  const jsonLd = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.title,
    description: descriptionHtml(job.description),
    url: absoluteUrl(page),
    directApply: false,
    identifier: { "@type": "PropertyValue", name: job.company, value: job.id },
    datePosted: (job.postedAt ?? job.firstSeenAt).toISOString(),
    validThrough: jobValidThrough(null),
    hiringOrganization: { "@type": "Organization", name: job.company },
    jobLocationType: "TELECOMMUTE",
    // Always present for remote roles: without it Google marks the job invalid (verified 2026-10-12); "Worldwide" when unknown.
    applicantLocationRequirements: (worldwide || names.length === 0 ? ["Worldwide"] : names).map((name) => ({ "@type": "Country", name })),
  };

  return (
    <Container className="pb-28 pt-10 lg:pb-20">
      {roleIndexable(job.words >= MIN_INDEX_WORDS && locale === "en", noindex) && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />}
      <Link href={TECH_LIST} className="text-sm font-medium text-text-muted hover:text-text">← {c.listTitle}</Link>
      {limit === "anon" || limit === "free" ? (
        <section role="status" className="mt-6 rounded-2xl border border-accent/40 bg-accent-soft p-6">
          <h2 className="text-lg font-semibold text-text">{limit === "anon" ? c.limitAnonTitle : c.limitFreeTitle}</h2>
          <p className="mt-2 text-sm text-text-muted">{limit === "anon" ? c.limitAnonBody : c.limitFreeBody}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <a href={limit === "anon" ? prefixed(locale, "/app/register?src=tech-limit-anon") : prefixed(locale, "/pro?src=tech-limit")}
              className="rounded-full bg-accent-button px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">{limit === "anon" ? c.limitAnonCta : c.limitFreeCta}</a>
            {!viaApp && <a href={`${goHref}&continue=1`} target="_blank" rel="noopener" className="text-sm font-medium text-text-muted underline underline-offset-4 hover:text-text">{c.continue}</a>}
          </div>
          <p className="mt-3 text-xs text-text-muted">{c.renews}</p>
        </section>
      ) : null}
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_320px]">
        <article>
          <span className="inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-strong">{c.badge}</span>
          <p className="mt-4 text-sm font-medium uppercase tracking-wide text-text-muted">{job.company}</p>
          <h1 className="font-display mt-1 text-3xl font-semibold leading-tight text-text sm:text-4xl">{job.title}</h1>
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-muted">
            <div><dt className="inline">{c.location}: </dt><dd className="inline text-text">{job.location || "Remote"}</dd></div>
            <div><dt className="inline">{c.posted}: </dt><dd className="inline text-text">{formatDate(job.postedAt ?? job.firstSeenAt, locale)}</dd></div>
            <div><dt className="inline">{c.checked}: </dt><dd className="inline text-text">{formatDate(job.lastSeenAt, locale)}</dd></div>
          </dl>
          {/* "Your match with this job" (switch job_match_card, off by default: renders nothing). */}
          <JobMatchSlot section="tech" slug={job.slug} locale={locale} jobRef={apply.job.ref} gate={apply.gate} apply={viaApp ? null : { kind: "external", href: apply.href }} />
          <div className="mt-6 lg:hidden"><ProCard c={c} href={prefixed(locale, "/pro?src=tech-job")} /></div>
          <section className="mt-8 rounded-2xl border border-line p-5">
            <h2 className="text-sm font-semibold text-text">{c.where}</h2>
            <p className="mt-2 text-sm text-text-muted">{where}</p>
            <CanApplyLive locale={locale} section="tech" slug={job.slug} />
          </section>
          {variants.length > 1 && (
            <section className="mt-6 rounded-2xl border border-line p-5">
              <h2 className="text-sm font-semibold text-text">{c.variantsTitle(variants.length)}</h2>
              <p className="mt-1 text-sm text-text-muted">{viaApp ? viaApp.copy.variantsNote : c.variantsBody}</p>
              <ul className="mt-4 divide-y divide-line">
                {variants.map((v, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 py-2 text-sm">
                    <span className="text-text">{v.location || "Remote"}</span>
                    {!viaApp && <a href={`${goHref}&v=${i}`} target="_blank" rel="noopener nofollow" className="shrink-0 font-medium text-accent-strong underline underline-offset-4 hover:text-text">{c.variantApply} →</a>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="mt-10">
            <h2 className="text-xl font-semibold text-text">{c.description}</h2>
            <div className="mt-4 space-y-4 leading-relaxed text-text-muted">
              {blocks.map((b, i) => b.kind === "list"
                ? <ul key={i} className="list-disc space-y-1 pl-5">{b.lines.map((l, k) => <li key={k}>{l}</li>)}</ul>
                : isSubheading(b.lines) ? <h3 key={i} className="pt-2 font-semibold text-text">{b.lines[0]}</h3>
                : <p key={i}>{b.lines.map((l, k) => <span key={k}>{k > 0 && <br />}{l}</span>)}</p>)}
            </div>
          </section>
          <p className="mt-10 text-sm text-text-muted">{c.source(job.company, ats)}{viaApp ? null : <>{" "}<a href={job.url} rel="nofollow noopener" target="_blank" className="underline underline-offset-4 hover:text-text">{job.url.replace(/^https?:\/\//, "").slice(0, 60)}</a></>}</p>
          <p className="mt-2 text-xs text-text-muted">{c.removal}</p>
          <TrustBlock locale={locale} data={extras.trust} />
          <JobFaq locale={locale} items={extras.faq} />
        </article>
        <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
          <div className="mb-5"><ProCard c={c} href={prefixed(locale, "/pro?src=tech-job")} /></div>
          {viaApp ? <ApplyAppButton {...viaApp} /> : <TechApplyButton {...apply} />}
          <p className="mt-6 text-center text-xs text-text-muted"><a href={techListPath(locale)} className="hover:text-text">{c.more}</a></p>
        </aside>
      </div>
      {viaApp ? <ApplyAppButton {...viaApp} sticky /> : <TechApplyButton {...apply} sticky />}
    </Container>
  );
}
