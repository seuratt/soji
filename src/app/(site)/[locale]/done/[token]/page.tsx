import type { Metadata } from "next";
import { ProCta } from "@/components/pro/pro-promo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { confirmCompleted } from "@/app/actions/followup";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function DonePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; token: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const { locale, token } = await params;
  const { ok } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("followup");

  const app = await prisma.jobApplication.findUnique({
    where: { token },
    select: {
      completedAt: true,
      job: { select: { company: true, slug: true, translations: { select: { locale: true, title: true } } } },
    },
  });
  const title = app
    ? (app.job.translations.find((x) => x.locale === locale) ?? app.job.translations.find((x) => x.locale === "en"))?.title ?? app.job.slug
    : "";

  return (
    <Container className="py-20">
      <div className="mx-auto max-w-lg rounded-2xl border border-surface-border bg-surface p-8 text-center">
        {!app ? (
          <p className="text-text-muted">{t("invalid")}</p>
        ) : ok || app.completedAt ? (
          <>
            <h1 className="font-display text-2xl font-semibold text-text">{t("doneThanksTitle")}</h1>
            <p className="mt-3 text-sm text-text-muted">{t("doneThanksBody")}</p>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-semibold text-text">{t("doneTitle")}</h1>
            <p className="mt-3 text-sm text-text-muted">{t("doneBody", { title, company: app.job.company })}</p>
            <form action={confirmCompleted.bind(null, token, locale)} className="mt-6">
              <button
                type="submit"
                className="rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90"
              >
                {t("doneButton")}
              </button>
            </form>
          </>
        )}
        <Link href="/jobs" className="mt-6 inline-block text-sm font-medium text-text-muted hover:text-text">
          {t("backToJobs")}
        </Link>
      </div>
      {app && (ok || app.completedAt) && (
        <div className="mx-auto mt-8 max-w-lg">
          <ProCta locale={locale} kind="applied" />
        </div>
      )}
    </Container>
  );
}
