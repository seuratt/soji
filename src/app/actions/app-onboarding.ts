"use server";

import { appDb, appJobReader } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { profileToPrefs } from "@/lib/app/match-adapter";
import { sojiMatches } from "@/lib/cv/match";
import { appLocale } from "@/lib/app/copy";
import { onboardingStepAllowed } from "@/lib/app/onboarding-v2";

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
