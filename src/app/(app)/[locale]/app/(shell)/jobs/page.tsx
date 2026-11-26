import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { allJobsForAccount } from "@/lib/app/jobs-feed";
import { JobsFeed } from "@/components/app/jobs-feed";
import { preparedRefs } from "@/lib/app/job-prep/service";
import { groupPriceFor } from "@/lib/pro/waitlist";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: JOBS_COPY[appLocale((await params).locale)].title };
}

/** "SOJI jobs" (spec 2026-11-12 §4): every open job for everyone; score, eligibility, order by profile and alerts for paid plans. */
export default async function JobsPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = JOBS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  // Spec 2026-11-12 §4: everyone sees every open SOJI job; paid plans get score, eligibility, order by profile and alerts.
  const scored = ent.can("alerts", "view");
  const [jobs, pref, profile, prepared] = await Promise.all([
    allJobsForAccount(account.id, l, { scored }),
    appDb().jobAlertPref.findUnique({ where: { accountId: account.id } }),
    appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { targetRoles: true } }),
    ent.paid ? preparedRefs(account.id) : {},
  ]);
  // SOJI Pro popup on "Open the listing" for free accounts (2026-11-26): the price this account would pay (its founder group or the normal one).
  const proMonthCents = ent.paid && !ent.readOnly ? null : await groupPriceFor(account).then((g) => g.price.month).catch(() => null);
  return (
    <JobsFeed
      jobs={jobs}
      c={c}
      locale={l}
      alert={pref?.frequency ?? "WEEKLY"}
      canEdit={ent.can("applications", "edit")}
      scored={scored}
      hasProfile={Array.isArray(profile?.targetRoles) && (profile!.targetRoles as unknown[]).length > 0}
      billingHref={appPath(l, "/billing")}
      profileHref={appPath(l, "/profile")}
      statusLabel={APPLICATIONS_COPY[l].status}
      now={new Date().toISOString()}
      prepared={prepared}
      proMonthCents={proMonthCents}
    />
  );
}
