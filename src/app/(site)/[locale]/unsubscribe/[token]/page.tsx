import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { UnsubscribeForm } from "@/components/unsubscribe-form";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}***@${domain}`;
}

export default async function UnsubscribePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; token: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  const { locale, token } = await params;
  const { c } = await searchParams;
  setRequestLocale(locale);
  const sub = await prisma.newsletterSubscriber.findUnique({ where: { token } });
  if (!sub) notFound();
  const t = await getTranslations("unsubscribe");

  return (
    <Container className="py-20 sm:py-28">
      <div className="mx-auto max-w-lg text-center">
        <h1 className="font-display text-3xl font-semibold text-text">{t("title")}</h1>
        <p className="mt-3 text-text-muted">{t("body", { email: maskEmail(sub.email) })}</p>
        {sub.unsubscribedAt ? (
          <>
            <p className="mt-6 text-lg font-semibold text-text">{t("doneTitle")}</p>
            <p className="mt-2 text-text-muted">{t("doneBody")}</p>
          </>
        ) : (
          <UnsubscribeForm token={token} campaignId={typeof c === "string" ? c.slice(0, 40) : undefined} button={t("button")} doneTitle={t("doneTitle")} doneBody={t("doneBody")} />
        )}
        <Link href="/jobs" className="mt-8 inline-block text-sm text-text-muted underline hover:text-text">
          {t("back")}
        </Link>
      </div>
    </Container>
  );
}
