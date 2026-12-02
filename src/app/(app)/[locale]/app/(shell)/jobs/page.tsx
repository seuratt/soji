import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { allJobsForAccount, worldTotalForAccount } from "@/lib/app/jobs-feed";
import { preparedRefs } from "@/lib/app/job-prep/service";
import { JobsClient } from "@/components/app/v2/screens/jobs/jobs-client";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import { cvMessages } from "@/lib/cv/i18n";
import { matchReasonList } from "@/lib/cv/target";
import { WHY_MAX } from "@/lib/app/job-panel";
import { jobWhere } from "@/lib/app/job-row";
import { fitReasonTexts } from "@/lib/app/fit-text";
import { fitWhyTexts, notFitText } from "@/lib/app/fit-why";
import { languageName } from "@/lib/job-facets";
import { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import { workRights } from "@/lib/app/visa-status";
import { visaRowText } from "@/lib/app/visa-text";

export const dynamic = "force-dynamic";

/** Stored frequency → one of the three choices (INSTANT was retired 2026-11-13 and reads as daily, as in v1). */
function alertFreq(f: string | undefined): "DAILY" | "WEEKLY" | "OFF" {
  return f === "OFF" ? "OFF" : f === "WEEKLY" || !f ? "WEEKLY" : "DAILY";
}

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
  const [jobs, pref, profile, prepared, worldTotal] = await Promise.all([
    // APP-549: the list also carries the Worldwide hybrid / on-site roles.
    allJobsForAccount(account.id, l, { scored, world: true }),
    appDb().jobAlertPref.findUnique({ where: { accountId: account.id } }),
    appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { targetRoles: true, workplaces: true, workCountries: true, workAuth: true, relocate: true, nationalities: true, country: true } }),
    ent.paid ? preparedRefs(account.id) : {},
    worldTotalForAccount(account.id, scored),
  ]);
  const hasProfile = Array.isArray(profile?.targetRoles) && (profile!.targetRoles as unknown[]).length > 0;
  // QA M1: answers to the wizard's "Onde e como" (without them the panel asks for them instead of an eligibility verdict).
  const listed = (v: unknown) => Array.isArray(v) && v.length > 0;
  const whereAnswered = !!profile && (listed(profile.workplaces) || listed(profile.workCountries) || listed(profile.workAuth) || !!profile.relocate);
    // "Porque te serve" (APP-517): the factors that scored, as texts, computed here (site CV texts, pt-PT country names).
    const m = cvMessages(l);
    const intl = l === "pt" ? "pt-PT" : l === "es" ? "es-ES" : "en";
    // The site texts are written to be joined inline ("treino de IA · aberta a todo o mundo"); as list items they start upper case.
    const item = (x: string) => x.charAt(0).toLocaleUpperCase(intl) + x.slice(1);
    // APP-551: the parts of the profile that counted (profession or area, kind of work, skills, level), then the engine's factors.
    const wz = WIZARD_V2_COPY[l];
    const whyLabels = { areaLevels: wz.areas.levels, seniority: wz.seniority.options, roles: m.cv.wizard.roles as Record<string, string> };
    return (
      <JobsClient
        jobs={jobs.map((j) => ({
          ...j,
          where: jobWhere(j, l, { ...c.v2, hybrid: c.v2.bar.mode.hybrid }),
          visaText: visaRowText(j.visa, l),
          // QA I1: only a fit has "Porque te serve"; a scored role that is not a fit says why (level, kind, language).
          notFitText: scored ? notFitText(j.notFit, c.v2.panel, (code) => languageName(code, intl).toLowerCase()) : undefined,
          why: j.matched && (j.reason || j.fitParts) ? fitWhyTexts(j.fitParts, j.reason ? matchReasonList(m, j.reason, intl) : [], c.v2.panel, whyLabels, WHY_MAX).map(item) : undefined,
          // APP-546 B: why a role sits at the end or carries a note, from the wizard's "Onde e como" answers.
          fitText: scored ? fitReasonTexts(j.fit?.reasons, l, WIZARD_V2_COPY[l].reasons, c.v2.world) : undefined,
        }))}
        c={c}
        locale={l}
        now={new Date().toISOString()}
        scored={scored}
        hasProfile={hasProfile}
        canEdit={ent.can("applications", "edit")}
        trialAvailable={!ent.paid && !account.trialUsedAt}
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
        worldBusy={!!jobs.worldBusy}
      />
    );
}
