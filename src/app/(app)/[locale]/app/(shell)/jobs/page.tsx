import { redirect } from "next/navigation";
import { preparedViewRedirect } from "./prepared-redirect";
import { appDb } from "@/lib/app/db";
import { ondaBFor, trialOfferedFor } from "@/lib/pro/onda-b-server";
import { panelOndaBCopy } from "@/lib/pro/onda-b-copy";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { allJobsForAccount, worldTotalForAccount } from "@/lib/app/jobs-feed";
import { preparedRefs } from "@/lib/app/job-prep/service";
import { JobsClient } from "@/components/app/v2/screens/jobs/jobs-client";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import { workRights } from "@/lib/app/visa-status";
import { withListTexts } from "@/lib/app/job-list-texts";
import { profileIsEmpty } from "@/lib/app/entry-setup";
import { entryJobRef } from "@/lib/app/preparation";
import { ondaAFor } from "@/lib/app/onda-a-server";
import { teaserSplit } from "@/lib/app/onda-a";
import { profileToPrefs } from "@/lib/app/match-adapter";
import { PLAN_CREDITS, PRO_CREDITS } from "@/lib/app/ai/credits";

export const dynamic = "force-dynamic";

/** Stored frequency → one of the three choices (INSTANT was retired 2026-11-13 and reads as daily, as in v1). */
function alertFreq(f: string | undefined): "DAILY" | "WEEKLY" | "OFF" {
  return f === "OFF" ? "OFF" : f === "WEEKLY" || !f ? "WEEKLY" : "DAILY";
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: JOBS_COPY[appLocale((await params).locale)].title };
}

/** "SOJI jobs" (spec 2026-11-12 §4): every open job for everyone; score, eligibility, order by profile and alerts for paid plans. */
export default async function JobsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const l = appLocale((await params).locale);
  // Distill 2026-12-13: "Preparadas" left Vagas for Candidaturas. Old links (`?view=prepared`, also the v3 shell's
  // preparation card) go there; with a job in the link, that job's panel opens in Vagas instead. `?view=ai|remote` need
  // nothing here: the bar shows them as Todas with the toggle on.
  const preparedRedirect = preparedViewRedirect(await searchParams, appPath(l, "/jobs"), appPath(l, "/applications"));
  if (preparedRedirect) redirect(preparedRedirect);
  const c = JOBS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  // Spec 2026-11-12 §4: everyone sees every open SOJI job; paid plans get score, eligibility, order by profile and alerts.
  const scored = ent.can("alerts", "view");
  // Onda A (Pedro 2026-12-13): the free plan sees the match level (forte / bom / fraco) and "Para ti"; the exact %, why and
  // what is missing stay Pro. The list is scored on the server and stripped by `teaserRows` before it leaves.
  const onda = !scored && (await ondaAFor(account));
  // Onda B (2026-12-13): free AI preparation, weekly job limit and the sale moments on the free plan.
  const ondaB = await ondaBFor(account);
  const [jobsRaw, pref, profile, prepared, worldTotal] = await Promise.all([
    // APP-549: the list also carries the Worldwide hybrid / on-site roles.
    // 02/12: only the first page of scored Worldwide rows; "Ver mais" pages the rest from the server's 5-minute set.
    allJobsForAccount(account.id, l, onda ? { scored: true, early: false, world: true, worldPage: true } : { scored, world: true, worldPage: true }),
    appDb().jobAlertPref.findUnique({ where: { accountId: account.id } }),
    appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { targetRoles: true, workplaces: true, workCountries: true, workAuth: true, relocate: true, nationalities: true, country: true, targetTitles: true, profession: true } }),
    ent.paid ? preparedRefs(account.id) : {},
    worldTotalForAccount(account.id, scored),
  ]);
  // CV-first wizard (2026-12-16): the free message offered before the account shows in that job's panel on any plan.
  const giftRefs = ent.paid ? [] : (await appDb().jobPrep.findMany({ where: { accountId: account.id, freeRegen: true, status: "READY", kind: "MESSAGE" }, select: { jobRef: true }, take: 5 })).map((r) => r.jobRef);
  const fullProfile = onda ? await appDb().proProfile.findUnique({ where: { accountId: account.id } }) : null;
  // Onda A: a free list keeps no score, eligibility or reasons (only the level and the "Para ti" place of each fit).
  const split = onda ? teaserSplit(jobsRaw) : null;
  const jobs = split ? Object.assign(split.rows, { worldBusy: jobsRaw.worldBusy, worldScored: undefined }) : jobsRaw;
  const teaser = onda && jobs.some((j) => j.level);
  const hasProfile = Array.isArray(profile?.targetRoles) && (profile!.targetRoles as unknown[]).length > 0;
  // QA M1: answers to the wizard's "Onde e como" (without them the panel asks for them instead of an eligibility verdict).
  const listed = (v: unknown) => Array.isArray(v) && v.length > 0;
  const whereAnswered = !!profile && (listed(profile.workplaces) || listed(profile.workCountries) || listed(profile.workAuth) || !!profile.relocate);
    return (
      <JobsClient
        jobs={withListTexts(jobs, l, scored)}
        c={c}
        locale={l}
        now={new Date().toISOString()}
        scored={scored}
        hasProfile={hasProfile}
        canEdit={ent.can("applications", "edit")}
        trialAvailable={!ent.paid && !account.trialUsedAt && (await trialOfferedFor(account))}
        trialErrors={BILLING_COPY[l].errors}
        billingHref={appPath(l, "/billing")}
        cvBase={appPath(l, "/cv")}
        appsHref={appPath(l, "/applications")}
        scamHref={appPath(l, "/scam-check")}
        prepared={prepared}
        alert={ent.can("alerts", "edit") ? alertFreq(pref?.frequency) : null}
        worldTotal={worldTotal.total}
        worldMixed={worldTotal.mixed}
        wizardHref={scored && !whereAnswered ? appPath(l, "/onboarding") : undefined}
        // APP-553: where the person may work without a visa (nationalities + authorisations; EU/EEA/CH free movement).
        visaRights={(() => {
          const r = workRights(profile);
          return r ? [...r].sort() : null;
        })()}
        // Round 2 M5: straight to the wizard step with nationality and "where you may work".
        profileWhereHref={appPath(l, "/onboarding?step=workAuth")}
        // Round 3 (Lead): residence alone is not a right to work; the panel asks about it for roles in that country.
        residence={profile?.country ? profile.country.toUpperCase() : null}
        // Funnel wave 0 (F1.1): signed up from this job and the profile is still empty → the panel asks 2 questions + the CV.
        entrySlug={account.entryJobSlug && profileIsEmpty(profile) ? entryJobRef(account.entryJobSlug) : null}
        // Onda A: levels + "Para ti" on the free plan; the match offer after applying (no usable profile yet); weekly alerts.
        giftNote={giftRefs.length ? { week: ondaB.on ? ondaB.settings.freeJobDetailsWeek : null, credits: PLAN_CREDITS.free, pro: PRO_CREDITS.month } : null}
        ondaB={!ent.paid && ondaB.on ? panelOndaBCopy(l, ondaB.settings.ondaBAnchor, ondaB.settings.ondaBMoments) : null}
        onda={onda ? { teaser, lockedStrong: split?.lockedStrong ?? 0, matchHref: teaser || (fullProfile && profileToPrefs(fullProfile)) ? null : appPath(l, "/onboarding"), alert: pref?.frequency === "WEEKLY" || pref?.frequency === "OFF" ? pref.frequency : null } : null}
        giftRefs={giftRefs}
        worldBusy={!!jobs.worldBusy}
        worldScored={jobs.worldScored}
      />
    );
}
