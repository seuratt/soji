import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { AlertsForm } from "@/components/alerts-form";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { ALERT_COUNTRY_OPTIONS, ALERT_FIELD_OPTIONS, ALERT_PAY_OPTIONS, prefsFromRow } from "@/lib/alerts";
import { countryName } from "@/lib/job-facets";
import { pick } from "@/lib/job-taxonomy";
import { TelegramCard } from "@/components/telegram-card";
import { telegramEnabled } from "@/lib/telegram";
import { TELEGRAM_COPY, telegramLocale } from "@/lib/telegram-copy";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AlertsPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const sub = await prisma.newsletterSubscriber.findUnique({ where: { token } });
  if (!sub) notFound();
  const t = await getTranslations("alerts");
  const prefs = prefsFromRow(sub);
  // Telegram alerts (spec 2026-11-18 §2): shown only once the bot is configured.
  const tg = telegramEnabled() ? await prisma.telegramLink.findUnique({ where: { subscriberId: sub.id }, select: { chatId: true } }) : null;

  const countries = ALERT_COUNTRY_OPTIONS.map((c) => ({ value: c.slug, label: countryName(c.iso, locale) })).sort(
    (a, b) => a.label.localeCompare(b.label, locale),
  );

  return (
    <Container className="py-16 sm:py-24">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{t("title")}</h1>
        <p className="mt-3 text-text-muted">{t("intro")}</p>

        {sub.unsubscribedAt ? (
          <p className="mt-8 rounded-2xl border border-line bg-paper-soft p-5 text-sm text-text-muted">{t("unsubscribed")}</p>
        ) : (
          <AlertsForm
            token={token}
            fields={ALERT_FIELD_OPTIONS.map((f) => ({ value: f.slug, label: pick(f.name, locale) }))}
            countries={countries}
            payOptions={ALERT_PAY_OPTIONS.map((n) => ({ value: String(n), label: t("payAtLeast", { amount: `$${n}` }) }))}
            selected={{ fields: prefs.fields, minPay: prefs.minPay ? String(prefs.minPay) : "", country: prefs.country ?? "", offers: !!sub.marketingConsentAt }}
            labels={{
              fieldsTitle: t("fieldsTitle"),
              fieldsHint: t("fieldsHint"),
              payTitle: t("payTitle"),
              payAny: t("payAny"),
              countryTitle: t("countryTitle"),
              countryAny: t("countryAny"),
              countryHint: t("countryHint"),
              offersTitle: t("offersTitle"),
              offersLabel: t("offersLabel"),
              offersHint: t("offersHint"),
              save: t("save"),
              saved: t("saved"),
              error: t("error"),
            }}
          />
        )}

        {!sub.unsubscribedAt && telegramEnabled() && <TelegramCard token={token} linked={!!tg?.chatId} labels={TELEGRAM_COPY[telegramLocale(locale)].card} />}

        <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {!sub.unsubscribedAt && (
            <Link href={`/unsubscribe/${token}`} className="text-text-muted underline hover:text-text">
              {t("unsubscribeLink")}
            </Link>
          )}
          <Link href="/jobs" className="text-text-muted underline hover:text-text">
            {t("back")}
          </Link>
        </div>
      </div>
    </Container>
  );
}
