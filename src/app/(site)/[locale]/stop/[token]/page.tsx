import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { stopReminders } from "@/app/actions/followup";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function StopPage({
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
    select: { email: true, remindersOptOut: true },
  });

  return (
    <Container className="py-20">
      <div className="mx-auto max-w-lg rounded-2xl border border-surface-border bg-surface p-8 text-center">
        {!app ? (
          <p className="text-text-muted">{t("invalid")}</p>
        ) : ok || app.remindersOptOut ? (
          <>
            <h1 className="font-display text-2xl font-semibold text-text">{t("stopDoneTitle")}</h1>
            <p className="mt-3 text-sm text-text-muted">{t("stopDoneBody")}</p>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-semibold text-text">{t("stopTitle")}</h1>
            <p className="mt-3 text-sm text-text-muted">{t("stopBody")}</p>
            <form action={stopReminders.bind(null, token, locale)} className="mt-6">
              <button
                type="submit"
                className="rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90"
              >
                {t("stopButton")}
              </button>
            </form>
          </>
        )}
        <Link href="/jobs" className="mt-6 inline-block text-sm font-medium text-text-muted hover:text-text">
          {t("backToJobs")}
        </Link>
      </div>
    </Container>
  );
}
