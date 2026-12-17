import { redirect } from "next/navigation";
import { CvFirstWelcome } from "@/components/cv-first/cv-first-welcome";
import { CV_FIRST_APP_COPY } from "@/lib/app/copy-cv-first-app";
import { appLocale, appPath } from "@/lib/app/copy";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { ondaBFor } from "@/lib/pro/onda-b-server";
import { ONDA_B_PRICE, PRO_CREDITS, eur, intlOf, wasPrice } from "@/lib/pro/onda-b";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: CV_FIRST_APP_COPY[appLocale((await params).locale)].docTitle, robots: { index: false } };
}

/**
 * CV-first welcome (Pedro's test 17/12): Pro offer → 3 Avi screens → "now your job", between the finish step and the job
 * panel. Paid accounts and accounts that did not come from the wizard go straight to the job.
 */
export default async function CvFirstWelcomePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ job?: string | string[] }> }) {
  const l = appLocale((await params).locale);
  const raw = (await searchParams).job;
  const ref = typeof raw === "string" && raw.length <= 300 ? raw : null;
  const jobHref = ref ? appPath(l, `/jobs?job=${encodeURIComponent(ref)}`) : appPath(l, "/jobs");
  const { account, ent } = await currentAccess();
  if (!account) redirect(appPath(l, "/login"));
  if (ent.paid || account.signupSrc !== "cv-first") redirect(jobHref);
  const [ondaB, prep] = await Promise.all([
    ondaBFor(account),
    ref ? appDb().jobPrep.findFirst({ where: { accountId: account.id, jobRef: ref }, select: { jobTitle: true, company: true } }) : null,
  ]);
  const intl = intlOf(l);
  const prices = ondaB.on
    ? { price: eur(ONDA_B_PRICE.month, intl), was: (() => { const w = wasPrice("month", ondaB.settings.ondaBAnchor); return w ? eur(w, intl) : null; })(), pass: eur(ONDA_B_PRICE.pass, intl) }
    : null;
  return (
    <CvFirstWelcome
      t={CV_FIRST_APP_COPY[l]}
      name={(account.name ?? "").split(/\s+/)[0] ?? ""}
      credits={PRO_CREDITS.month}
      prices={prices}
      billingHref={appPath(l, "/billing")}
      jobHref={jobHref}
      job={prep ? { title: prep.jobTitle, company: prep.company } : null}
    />
  );
}
