"use server";

import { z } from "zod";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { profileToPrefs } from "@/lib/app/match-adapter";
import { allJobsForAccount } from "@/lib/app/jobs-feed";
import { forYouCandidates } from "@/lib/app/for-you-pick";
import { fitPercent } from "@/lib/app/fit-band";
import { lockedStrongSlugs, matchLevel, type MatchLevel } from "@/lib/app/onda-a";
import { ondaAFor } from "@/lib/app/onda-a-server";
import { saveProfileSection } from "@/app/actions/app-profile";
import { saveWizardAnswers } from "@/app/actions/app-onboarding";
import { ROLE_TYPES } from "@/lib/cv/constants";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { PROFESSION_MAX_LEN } from "@/lib/app/profile-profession";
import { DONE, legacyOnboarding, stepsDone } from "@/lib/app/wizard-graph";
import { WORKPLACES } from "@/lib/app/wizard-where";

/**
 * Onda A · the 3-step wizard's server side (Pedro 2026-12-13). Every action re-checks the switch on the server; the saves
 * reuse the wizard's and the profile's own actions (same validation, same tables).
 */

const basicsSchema = z.object({
  country: z.string().trim().toUpperCase().refine((c) => (COUNTRY_CODES as readonly string[]).includes(c)),
  profession: z.string().trim().min(2).max(PROFESSION_MAX_LEN),
  roles: z.array(z.enum(ROLE_TYPES)).min(1).max(ROLE_TYPES.length),
  workplaces: z.array(z.enum(WORKPLACES)).min(1).max(WORKPLACES.length),
});
export type QuickBasics = z.infer<typeof basicsSchema>;

/** Step 2 "Confirma o essencial": country of residence, the role (free text → profession and title), its areas, workplace. */
export async function quickSaveBasics(payload: QuickBasics): Promise<{ ok: true } | { ok: false; error: "signed_out" | "forbidden" | "invalid" }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!(await ondaAFor(account))) return { ok: false, error: "forbidden" };
  const p = basicsSchema.safeParse(payload);
  if (!p.success) return { ok: false, error: "invalid" };
  const d = p.data;
  const a = await saveProfileSection("eligibility", { country: d.country }, { quiet: true });
  if (!a.ok) return { ok: false, error: "invalid" };
  const b = await saveProfileSection("preferences", { targetRoles: d.roles }, { quiet: true });
  if (!b.ok) return { ok: false, error: "invalid" };
  const cur = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { workCountries: true } });
  const wc = Array.isArray(cur?.workCountries) && cur.workCountries.length ? undefined : [d.country];
  const c = await saveWizardAnswers({ profession: d.profession, professionEsco: null, targetTitles: [d.profession.slice(0, 60)], workplaces: d.workplaces, ...(wc ? { workCountries: wc } : {}) });
  if (!c.ok) return { ok: false, error: "invalid" };
  return { ok: true };
}

export type QuickJob = { slug: string; title: string; company: string; level: MatchLevel; /** Paid plans only. */ score: number | null };
export type QuickMatch = {
  /** Every open role that fits (the same set Vagas › Para ti takes its 10 from). */
  count: number;
  jobs: QuickJob[];
  paid: boolean;
  /** Free plan: strong fits left out of `jobs` (Pedro 14/12); 0 on Pro. */
  lockedStrong: number;
  /** Current alert frequency; `daily` = the plan may pick daily (Pro). */
  alerts: { frequency: "DAILY" | "WEEKLY" | "OFF" | null; daily: boolean };
};

/**
 * Step 3 "O teu match": the 10 best fits with their level. The free plan gets the level only (forte / bom / fraco): the
 * exact %, why and what is missing stay Pro and never leave the server. Null without a usable profile (no role).
 */
export async function quickMatch(locale: string): Promise<QuickMatch | null> {
  const { account, ent } = await currentAccess();
  if (!account || !(await ondaAFor(account))) return null;
  const p = await appDb().proProfile.findUnique({ where: { accountId: account.id } });
  if (!p || !profileToPrefs(p)) return null;
  const paid = ent.can("weeklyMatch", "view");
  const rows = await allJobsForAccount(account.id, appLocale(locale), { scored: true, early: paid, world: true });
  const fits = forYouCandidates(rows);
  // Pedro 14/12: the free plan sees its best STRONG_FREE strong fits here too; the rest are only counted.
  const hidden = paid ? new Set<string>() : lockedStrongSlugs(fits);
  const jobs = fits.filter((j) => !hidden.has(j.slug)).slice(0, 10).map((j) => ({ slug: j.slug, title: j.title, company: j.company, level: matchLevel(j.score) ?? "weak", score: paid ? fitPercent(j, true) : null }));
  const pref = await appDb().jobAlertPref.findUnique({ where: { accountId: account.id }, select: { frequency: true } });
  const f = pref?.frequency;
  const frequency = f === "OFF" ? "OFF" : f === "WEEKLY" ? "WEEKLY" : f ? (ent.can("alerts", "edit") ? "DAILY" : "WEEKLY") : null;
  return { count: fits.length, jobs, paid, lockedStrong: hidden.size, alerts: { frequency, daily: ent.can("alerts", "edit") } };
}

/** End of the 3 steps: the wizard counts as finished (Hoje's setup card leaves; "Melhora o teu match" takes its place). */
export async function quickFinish(): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  if (!account || !(await ondaAFor(account))) return { ok: false };
  if (account.wizardAt === DONE) return { ok: true };
  await appDb().academyLearner.update({
    where: { id: account.id },
    data: { wizardAt: DONE, wizardStep: stepsDone(DONE, { goals: [], workTypes: [] }).done, onboardingStep: legacyOnboarding(DONE, account.onboardingStep) },
  });
  return { ok: true };
}
