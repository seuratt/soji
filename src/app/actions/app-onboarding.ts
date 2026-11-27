"use server";

import { appDb, appJobReader } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { profileToPrefs } from "@/lib/app/match-adapter";
import { sojiMatches } from "@/lib/cv/match";
import { appLocale } from "@/lib/app/copy";
import { onboardingStepAllowed } from "@/lib/app/onboarding-v2";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allJobsForAccount } from "@/lib/app/jobs-feed";
import { forYouCandidates } from "@/lib/app/for-you-pick";
import { EQUIPMENT, EXPERIENCE, GOALS, START_WHEN, legacyOnboardingStep, wizardStepAllowed } from "@/lib/app/profile-wizard";

/** Onboarding progress (APP-060): 0..5, 5 = finished. Only moves forward, so going back does not lose progress. */
export async function setOnboardingStep(step: number): Promise<void> {
  const { account } = await currentAccess();
  if (!account) return;
  // APP-533 QA M1: forward only, at most two steps at a time, so the onboarding cannot be marked finished by jumping
  // straight to the last step (step 1 → 3 is the "fill in by hand" path).
  if (onboardingStepAllowed(step, account.onboardingStep)) await appDb().academyLearner.update({ where: { id: account.id }, data: { onboardingStep: step } });
}

export type FirstMatch = { slug: string; title: string; company: string; score: number };

/** Step 5: up to 5 open SOJI roles for the saved profile, from the same engine as the CV Review (no AI). Paid plans only. */
export async function firstMatches(locale: string): Promise<FirstMatch[] | null> {
  const { account, ent } = await currentAccess();
  if (!account || !ent.can("weeklyMatch", "view")) return null;
  const [p, exps, skills] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId: account.id } }),
    appDb().proExperience.findMany({ where: { accountId: account.id }, select: { title: true, bullets: true } }),
    appDb().proSkill.findMany({ where: { accountId: account.id }, select: { name: true } }),
  ]);
  if (!p) return [];
  const input = profileToPrefs(p);
  if (!input) return [];
  // Profile text only orders roles by closeness; it never leaves the server.
  const text = [p.headline, p.summary, ...exps.map((e) => `${e.title} ${Array.isArray(e.bullets) ? e.bullets.join(" ") : ""}`), ...skills.map((s) => s.name)].filter(Boolean).join("\n");
  const matches = await sojiMatches(input.prefs, input.targetField, appLocale(locale), text, { source: appJobReader() });
  return matches.slice(0, 5).map((m) => ({ slug: m.job.slug, title: m.job.translation?.title ?? m.job.slug, company: m.job.company, score: m.score }));
}

// ---------------------------------------------------------------------------------------------------------------
// APP-544 · profile wizard after sign-up (v2). v1 keeps setOnboardingStep / firstMatches above.
// ---------------------------------------------------------------------------------------------------------------

/**
 * Wizard progress (completed screens 1..10, forward only, at most two at a time). Keeps `onboardingStep` in step so the
 * weekly e-mail (≥ 4), Hoje's setup banner (< 5) and the admin stats read the same thing as before.
 */
export async function setWizardStep(step: number): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false };
  const stored = account.wizardStep ?? 0;
  if (!wizardStepAllowed(step, stored)) return { ok: false };
  await appDb().academyLearner.update({ where: { id: account.id }, data: { wizardStep: step, onboardingStep: legacyOnboardingStep(step, account.onboardingStep) } });
  return { ok: true };
}

const wizardAnswersSchema = z.object({
  goal: z.enum(GOALS).nullable().optional(),
  startWhen: z.enum(START_WHEN).nullable().optional(),
  experience: z.enum(EXPERIENCE).nullable().optional(),
  equipment: z.array(z.enum(EQUIPMENT)).max(EQUIPMENT.length).optional(),
});

/** Goal, start, experience and equipment (APP-544). Every plan (they shape Hoje and the job panel). Partial: absent keys are kept. */
export async function saveWizardAnswers(payload: unknown): Promise<{ ok: true } | { ok: false; error: "signed_out" | "invalid" }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const p = wizardAnswersSchema.safeParse(payload);
  if (!p.success) return { ok: false, error: "invalid" };
  const d = p.data;
  const data = Object.fromEntries(
    Object.entries({ goal: d.goal, startWhen: d.startWhen, experience: d.experience, equipment: d.equipment ? [...new Set(d.equipment)] : undefined }).filter(([, v]) => v !== undefined),
  );
  await appDb().proProfile.upsert({ where: { accountId: account.id }, update: data, create: { accountId: account.id, ...data } });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
}

export type WizardJob = { slug: string; title: string; company: string };
export type WizardResult = { count: number; jobs: WizardJob[]; scored: boolean };

/**
 * Screen 10 (APP-544): the real number of open jobs that fit the saved profile and that the ad does not rule out
 * (`forYouCandidates`, the list Vagas › Para ti takes its first 10 from), and the first 3. The free plan gets the same
 * count and titles, never the score or the eligibility (R4: real data, value hidden). Null without a target role.
 */
export async function wizardResult(locale: string): Promise<WizardResult | null> {
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const scored = ent.can("weeklyMatch", "view");
  // Without a kind of work there is nothing to match: say so (the screen asks to pick one), never "0 jobs".
  const p = await appDb().proProfile.findUnique({ where: { accountId: account.id } });
  if (!p || !profileToPrefs(p)) return null;
  // Paid plans: exactly what Vagas loads (early access included). Free: scored on the server for the count, but only
  // public jobs (no early access) and only titles leave the server.
  const rows = await allJobsForAccount(account.id, appLocale(locale), { scored: true, early: scored });
  const fits = forYouCandidates(rows);
  return { count: fits.length, jobs: fits.slice(0, 3).map((j) => ({ slug: j.slug, title: j.title, company: j.company })), scored };
}
