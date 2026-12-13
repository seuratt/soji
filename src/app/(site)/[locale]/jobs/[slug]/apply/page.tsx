import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { TextArrow } from "@/components/text-arrow";
import { ApplyForm } from "@/components/apply-form";
import { Link } from "@/i18n/navigation";
import { getJobBySlug, isJobOpen } from "@/lib/jobs";
import { indexAlternates, localizedPath, localizedUrl } from "@/lib/seo";
import { describeLocation } from "@/lib/location";
import { formatSalary } from "@/lib/utils";
import { WhatsAppShareButton } from "@/components/whatsapp-share-button";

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
  const t = await getTranslations({ locale, namespace: "applyForm" });
  return {
    title: t("title", { title: job.translation?.title ?? "" }),
    alternates: indexAlternates(locale, `jobs/${slug}/apply`, false),
    robots: { index: false, follow: true },
  };
}

export default async function JobApplyPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const job = await getJobBySlug(slug, locale);
  if (!job) notFound();
  if (!isJobOpen(job) || job.earlyUntil) redirect(localizedPath(locale, `jobs/${slug}`));

  const t = await getTranslations("applyForm");
  const place = describeLocation(job.location, job.remote, locale);

  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-xl">
        <Link
          href={`/jobs/${job.slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text"
        >
          <TextArrow dir="left" />
          {t("backToOpportunity")}
        </Link>

        <h1 className="font-display mt-4 text-2xl font-semibold text-text sm:text-3xl">
          {t("title", { title: job.translation?.title ?? "" })}
        </h1>
        <p className="mt-2 text-text-muted">{t("subtitle")}</p>

        <div className="mt-8">
          <ApplyForm jobId={job.id} locale={locale} />
        </div>

        <WhatsAppShareButton
          className="mt-10 border-t border-line pt-6"
          withHint
          locale={locale}
          url={localizedUrl(locale, `jobs/${job.slug}`)}
          title={job.translation?.title ?? job.slug}
          pay={formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency)}
          where={{ remote: job.remote, worldwide: place.worldwide, label: place.label }}
          content="apply-page"
        />
      </div>
    </Container>
  );
}
