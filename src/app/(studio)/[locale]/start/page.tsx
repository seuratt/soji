import { passwordAuthOn } from "@/lib/app/password-auth";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CvFirstWizard } from "@/components/cv-first/cv-first-wizard";
import { cvFirstCopy } from "@/lib/app/copy-cv-first";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { appLocale, appPath } from "@/lib/app/copy";
import { getAppSettings } from "@/lib/app/settings";
import { cvFirstOn } from "@/lib/app/cv-first/core";
import { turnstileSiteKey } from "@/lib/app/cv-first/turnstile";
import { currentJobPrepConsentVersion } from "@/lib/app/job-prep/core";
import { getLearner } from "@/lib/academy/session";
import { entryJobRef } from "@/lib/app/preparation";
import { redirect } from "next/navigation";

/**
 * Public CV-first wizard (SPEC_WIZARD_CV_PRIMEIRO_2026-12-16): CV → 3 questions → jobs → account. 404 while the switch
 * `cv_first` is off (preview: anyone with the link may open it; the site's links point here only when it is "on").
 * Never indexed. Signed-in people go to the App (old accounts: nothing changes).
 */
export const dynamic = "force-dynamic";
type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const c = cvFirstCopy((await params).locale);
  return { title: c.metaTitle, description: c.metaDesc, robots: { index: false, follow: false } };
}

export default async function CvFirstPage({ params, searchParams }: { params: Params; searchParams: Promise<{ job?: string; cvfirst?: string; pw?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  const settings = await getAppSettings().catch(() => null);
  if (!settings || !cvFirstOn(settings, { query: sp.cvfirst ?? null })) notFound();
  const l = appLocale(locale);
  const job = entryJobRef(sp.job);
  if (await getLearner().catch(() => null)) redirect(appPath(l, job ? `/jobs?job=${encodeURIComponent(job)}` : "/jobs"));
  const prefix = locale === "en" ? "" : `/${locale}`;
  const appPrefix = l === "en" ? "" : `/${l}`;
  return (
    <main className="v2-cf-page">
      <CvFirstWizard
        locale={locale}
        appLocale={l}
        copy={cvFirstCopy(locale)}
        auth={{ c: APP_AUTH_COPY[l], v: AUTH_V2_COPY[l], termsHref: `${appPrefix}/terms`, privacyHref: `${appPrefix}/privacy`, forgotHref: appPath(l, "/forgot"), passwords: passwordAuthOn(settings, { query: sp.pw ?? null }) }}
        origin={job}
        siteKey={turnstileSiteKey()}
        consentVersion={currentJobPrepConsentVersion(settings.aiCodexConsent)}
        providers={settings.aiCodexConsent ? "Anthropic / OpenAI" : "Anthropic"}
        studioHref={`${appPrefix}/cv-review/editor`}
        homeHref={prefix || "/"}
      />
    </main>
  );
}
