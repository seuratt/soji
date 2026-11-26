import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { allJobsForAccount } from "@/lib/app/jobs-feed";
import { JobsFeed } from "@/components/app/jobs-feed";
import { preparedRefs } from "@/lib/app/job-prep/service";
import { JobsV2Bridge } from "@/components/app/jobs-v2-bridge";
import { jobWhere } from "@/lib/app/job-row";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { readyOverride, screenReady, V2_SCREENS } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";

/** Stored frequency → one of the three choices (INSTANT was retired 2026-11-13 and reads as daily, as in v1). */
function alertFreq(f: string | undefined): "DAILY" | "WEEKLY" | "OFF" {
  return f === "OFF" ? "OFF" : f === "WEEKLY" || !f ? "WEEKLY" : "DAILY";
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: JOBS_COPY[appLocale((await params).locale)].title };
}

/** "SOJI jobs" (spec 2026-11-12 §4): every open job for everyone; score, eligibility, order by profile and alerts for paid plans. */
export default async function JobsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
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
  const hasProfile = Array.isArray(profile?.targetRoles) && (profile!.targetRoles as unknown[]).length > 0;
  // APP-515: the v2 screen once Jobs is marked ready (APP-516/517 flip V2_SCREENS.jobs; development: `?v2ready=jobs`).
  if ((await currentUiVersion()) === "v2" && screenReady("jobs", readyOverride(toSearchParams(await searchParams)) ?? V2_SCREENS)) {
    return (
      <JobsV2Bridge
        jobs={jobs.map((j) => ({ ...j, where: jobWhere(j, l, c.v2) }))}
        c={c}
        locale={l}
        now={new Date().toISOString()}
        scored={scored}
        hasProfile={hasProfile}
        canEdit={ent.can("applications", "edit")}
        billingHref={appPath(l, "/billing")}
        prepared={prepared}
        alert={ent.can("alerts", "edit") ? alertFreq(pref?.frequency) : null}
      />
    );
  }
  return (
    <JobsFeed
      jobs={jobs}
      c={c}
      locale={l}
      alert={pref?.frequency ?? "WEEKLY"}
      canEdit={ent.can("applications", "edit")}
      scored={scored}
      hasProfile={hasProfile}
      billingHref={appPath(l, "/billing")}
      profileHref={appPath(l, "/profile")}
      statusLabel={APPLICATIONS_COPY[l].status}
      now={new Date().toISOString()}
      prepared={prepared}
    />
  );
}
