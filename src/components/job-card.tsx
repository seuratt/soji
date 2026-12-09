import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatSalary } from "@/lib/utils";
import { CompanyLogo } from "@/components/company-logo";
import { describeLocation } from "@/lib/location";
import { verifiedOn, verifiedWhen } from "@/lib/verified";
import { SaveJobButton } from "@/components/save-job-button";

export type JobCardData = {
  slug: string;
  company: string;
  companyLogo?: string | null;
  location: string;
  remote: boolean;
  /** Absent for roles whose source does not say (Tech & Startups). */
  contractType?: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "FREELANCE";
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  featured?: boolean;
  title: string;
  summary: string;
  verifiedAt?: Date | null;
  /** Page of the role; default /jobs/{slug}. */
  href?: string;
  /** Small label next to the logo (e.g. "Tech & Startups"). */
  badge?: string;
  /** Pay already written out with its period ("$120,000–$150,000 / year"); replaces the hourly salaryMin/salaryMax line. */
  salaryText?: string | null;
  /** Saved roles only know the referral jobs table. */
  saveable?: boolean;
};

export function JobCard({ job }: { job: JobCardData }) {
  const t = useTranslations("jobs");
  const tv = useTranslations("verified");
  const locale = useLocale();
  // Recent check (48 h) keeps the green dot; the date is always the one of the last check (Onda 1: "verificada a DD/MM").
  const recent = verifiedWhen(job.verifiedAt, locale);
  const verified = verifiedOn(job.verifiedAt, locale);
  const salary = job.salaryText ?? formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency);
  const place = describeLocation(job.location, job.remote, locale);

  return (
    <article className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-surface-border bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:bg-surface-hover">
      <div>
        <div className="flex items-center justify-between">
          <CompanyLogo company={job.company} />
          <div className="flex items-center gap-2">
            {job.badge && (
              <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">{job.badge}</span>
            )}
            {job.featured && (
              <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">
                {t("featured")}
              </span>
            )}
            {job.saveable !== false && <SaveJobButton slug={job.slug} locale={locale} />}
          </div>
        </div>

        <span className="mt-4 block text-[13px] font-medium uppercase tracking-wide text-text-muted">
          {job.company}
        </span>
        <h3 className="mt-1.5 text-lg font-semibold leading-snug text-text">
          {/* The link text is just the title; the overlay makes the whole card clickable. */}
          <Link href={job.href ?? `/jobs/${job.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {job.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm text-text-muted">{job.summary}</p>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-surface-border pt-4 text-[13px] text-text-muted">
        <span>
          {job.remote ? [t("remote"), place.shortLabel].filter(Boolean).join(" · ") : place.label}
        </span>
        {job.contractType && (
          <>
            <span className="opacity-40">·</span>
            <span>{t(`contract.${job.contractType}`)}</span>
          </>
        )}
        {salary && (
          <>
            <span className="opacity-40">·</span>
            <span className="font-medium text-text">{salary}</span>
          </>
        )}
        {verified && (
          <>
            <span className="opacity-40">·</span>
            <span className="inline-flex items-center gap-1.5" title={tv("tooltip")}>
              <span className={recent ? "size-1.5 rounded-full bg-emerald-400" : "size-1.5 rounded-full bg-text-muted"} aria-hidden="true" />
              {tv("labelOn", { date: verified })}
            </span>
          </>
        )}
      </div>

      <span aria-hidden="true" className="pointer-events-none absolute right-5 top-5 hidden h-8 w-8 -translate-y-1 items-center justify-center rounded-full border border-surface-border bg-white/5 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path
            d="M2.5 9.5L9.5 2.5M9.5 2.5H4M9.5 2.5V8"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-text"
          />
        </svg>
      </span>
    </article>
  );
}
