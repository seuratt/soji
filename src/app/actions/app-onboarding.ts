"use server";

import { appDb, appJobReader } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { profileToPrefs } from "@/lib/app/match-adapter";
import { sojiMatches } from "@/lib/cv/match";
import { appLocale } from "@/lib/app/copy";
import { onboardingStepAllowed } from "@/lib/app/onboarding-v2";
import { z } from "zod";
import { allJobsForAccount, worldFitsForWizard } from "@/lib/app/jobs-feed";
import { forYouCandidates } from "@/lib/app/for-you-pick";
import { jobWorkTypes } from "@/lib/app/job-work-types";
import { professionText } from "@/lib/app/profession-text";
import { MAX_AREAS, PROFESSION_MAX_LEN, asAreas, isPickId } from "@/lib/app/profile-profession";
import { COMPANY_SIZES, EDUCATION, EQUIPMENT, EXPERIENCE, GOALS, MAX_TITLES, MAX_WIZARD_SKILLS, NOTICE, SCHEDULES, SEARCHING, SECTORS, SENIORITY, SITUATIONS, SKILL_MAX_LEN, START_WHEN, TITLE_MAX_LEN, WORK_TYPES, asTitles, asWorkTypes, goalsOf, mainGoal, mainWorkType, type WorkType } from "@/lib/app/profile-wizard";
import { asMinPay, asPayMin, hourlyUsd } from "@/lib/app/wizard-pay";
import { legacyOnboarding, progressAllowed, stepsDone, storedProgress, type Progress, type WizardAnswers } from "@/lib/app/wizard-graph";
import { DISTANCES, MAX_CITIES, MAX_COUNTRIES, RELOCATE, RELOCATE_WHEN, TZ_RANGES, VISA_NEED, WORKPLACES, asCities, asCountries, asScope, asWorkCountries, asWorkplaces } from "@/lib/app/wizard-where";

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
  const text = [p.headline, p.summary, ...exps.map((e) => `${e.title} ${Array.isArray(e.bullets) ? e.bullets.join(" ") : ""}`), ...skills.map((s) => s.name), professionText(p)].filter(Boolean).join("\n");
  const matches = await sojiMatches(input.prefs, input.targetField, appLocale(locale), text, { source: appJobReader() });
  return matches.slice(0, 5).map((m) => ({ slug: m.job.slug, title: m.job.translation?.title ?? m.job.slug, company: m.job.company, score: m.score }));
}

// ---------------------------------------------------------------------------------------------------------------
// APP-544/546 · adaptive profile wizard after sign-up (v2). v1 keeps setOnboardingStep / firstMatches above.
// ---------------------------------------------------------------------------------------------------------------

/** The answers that decide which steps are visible, read from the saved profile (the server never trusts the browser's). */
async function graphAnswers(accountId: string): Promise<WizardAnswers> {
  const p = await appDb().proProfile.findUnique({ where: { accountId }, select: { goals: true, goal: true, workTypes: true, workplaces: true, cities: true, country: true, nationalities: true, workCountries: true, remoteScope: true } });
  return {
    goals: goalsOf(p),
    workTypes: asWorkTypes(p?.workTypes),
    workplaces: asWorkplaces(p?.workplaces),
    cities: asCities(p?.cities),
    country: p?.country ?? null,
    nationalities: asCountries(p?.nationalities),
    workCountries: asWorkCountries(p?.workCountries),
    remoteScope: asScope(p?.remoteScope),
  };
}

/**
 * Wizard progress (APP-546): the id of the furthest completed step, or "done". Forward only, at most two visible steps
 * at a time (wizard-graph.ts `progressAllowed`). Keeps `onboardingStep` in step (3, 4, 5) for the weekly e-mail, Hoje's
 * banner and the admin stats; `wizardStep` (APP-544 counter) keeps the completed count.
 */
export async function setWizardProgress(target: string): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false };
  const stored = storedProgress(account);
  const a = await graphAnswers(account.id);
  if (!progressAllowed(target, stored, a)) return { ok: false };
  const t = target as Progress;
  await appDb().academyLearner.update({
    where: { id: account.id },
    data: { wizardAt: t, wizardStep: stepsDone(t, a).done, onboardingStep: legacyOnboarding(t, account.onboardingStep) },
  });
  return { ok: true };
}

const wizardAnswersSchema = z
  .object({
    goals: z.array(z.enum(GOALS)).max(GOALS.length).optional(),
    goalMain: z.enum(GOALS).nullable().optional(),
    workTypes: z.array(z.enum(WORK_TYPES)).max(WORK_TYPES.length).optional(),
    workTypeMain: z.enum(WORK_TYPES).nullable().optional(),
    targetTitles: z.array(z.string().trim().min(1).max(TITLE_MAX_LEN)).max(MAX_TITLES).optional(),
    sectorsSeek: z.array(z.enum(SECTORS)).max(SECTORS.length).optional(),
    sectorsAvoid: z.array(z.enum(SECTORS)).max(SECTORS.length).optional(),
    startWhen: z.enum(START_WHEN).nullable().optional(),
    experience: z.enum(EXPERIENCE).nullable().optional(),
    equipment: z.array(z.enum(EQUIPMENT)).max(EQUIPMENT.length).optional(),
    // APP-546 B · "Onde e como".
    workplaces: z.array(z.enum(WORKPLACES)).max(WORKPLACES.length).optional(),
    remoteScope: z.array(z.string().trim().min(2).max(9)).max(MAX_COUNTRIES).optional(),
    tzRange: z.enum(TZ_RANGES).nullable().optional(),
    cities: z.array(z.object({ city: z.string().trim().min(1).max(80), country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).nullable() })).max(MAX_CITIES).optional(),
    maxDistanceKm: z.number().int().refine((n) => (DISTANCES as readonly number[]).includes(n)).nullable().optional(),
    nationalities: z.array(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/)).max(MAX_COUNTRIES).optional(),
    workCountries: z.array(z.string().trim().min(2).max(9)).max(MAX_COUNTRIES).optional(),
    relocate: z.enum(RELOCATE).nullable().optional(),
    relocateCountries: z.array(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/)).max(MAX_COUNTRIES).optional(),
    relocateWhen: z.enum(RELOCATE_WHEN).nullable().optional(),
    visaNeed: z.enum(VISA_NEED).nullable().optional(),
    remoteAbroad: z.boolean().nullable().optional(),
    // APP-546 C · "Experiência" and "Condições".
    seniority: z.enum(SENIORITY).nullable().optional(),
    // APP-550 · detailed profile: profession (ESCO or free text), its ESCO id, up to 5 secondary areas with a level.
    profession: z.string().trim().max(PROFESSION_MAX_LEN).nullable().optional(),
    professionEsco: z.string().refine(isPickId).nullable().optional(),
    secondaryAreas: z.array(z.unknown()).max(MAX_AREAS).optional(),
    educationLevel: z.enum(EDUCATION).nullable().optional(),
    situation: z.enum(SITUATIONS).nullable().optional(),
    searchingFor: z.enum(SEARCHING).nullable().optional(),
    // QA M7: the same 10 as the screen. `skillsRemoved`: saved skills the person took out (the only ones deleted).
    skills: z.array(z.string().trim().min(1).max(SKILL_MAX_LEN)).max(MAX_WIZARD_SKILLS).optional(),
    skillsRemoved: z.array(z.string().trim().min(1).max(SKILL_MAX_LEN)).max(50).optional(),
    minPay: z.record(z.string(), z.unknown()).optional(),
    noticePeriod: z.enum(NOTICE).nullable().optional(),
    schedules: z.array(z.enum(SCHEDULES)).max(SCHEDULES.length).nullable().optional(),
    companySizes: z.array(z.enum(COMPANY_SIZES)).max(COMPANY_SIZES.length).optional(),
    inclusiveHints: z.boolean().nullable().optional(),
  })
  // A principal must be one of the picked ones; a sector cannot be both sought and avoided.
  .refine((d) => !d.goalMain || !d.goals || d.goals.includes(d.goalMain), { path: ["goalMain"] })
  .refine((d) => !d.workTypeMain || !d.workTypes || d.workTypes.includes(d.workTypeMain), { path: ["workTypeMain"] })
  .refine((d) => !d.sectorsSeek || !d.sectorsAvoid || !d.sectorsSeek.some((x) => d.sectorsAvoid!.includes(x)), { path: ["sectorsAvoid"] })
  // Minimum pay: only the four kinds, each in one of its formats (or "undisclosed").
  .refine((d) => !d.minPay || Object.entries(d.minPay).every(([k, v]) => (WORK_TYPES as readonly string[]).includes(k) && asPayMin(k as WorkType, v) !== null), { path: ["minPay"] });

/**
 * Wizard answers (APP-544/546). Every plan (they shape Hoje, Vagas and the job panel). Partial: absent keys are kept.
 * Saving goals also writes `goal` (the principal) for older readers; saving a list drops a principal no longer in it.
 */
export async function saveWizardAnswers(payload: unknown): Promise<{ ok: true } | { ok: false; error: "signed_out" | "invalid" }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const p = wizardAnswersSchema.safeParse(payload);
  if (!p.success) return { ok: false, error: "invalid" };
  const d = p.data;
  const uniq = <T,>(x: T[] | undefined) => (x ? [...new Set(x)] : undefined);
  const data: Record<string, unknown> = Object.fromEntries(
    Object.entries({
      goals: uniq(d.goals),
      goalMain: d.goalMain,
      workTypes: uniq(d.workTypes),
      workTypeMain: d.workTypeMain,
      targetTitles: d.targetTitles ? asTitles(d.targetTitles) : undefined,
      sectorsSeek: uniq(d.sectorsSeek),
      sectorsAvoid: uniq(d.sectorsAvoid),
      startWhen: d.startWhen,
      experience: d.experience,
      equipment: uniq(d.equipment),
      workplaces: d.workplaces ? asWorkplaces(d.workplaces) : undefined,
      // Unknown tokens are dropped (asScope / asWorkCountries keep ISO-2, EU, EEA, SCHENGEN and, for the scope, worldwide).
      remoteScope: d.remoteScope ? asScope(d.remoteScope) : undefined,
      tzRange: d.tzRange,
      cities: d.cities ? asCities(d.cities) : undefined,
      maxDistanceKm: d.maxDistanceKm,
      nationalities: d.nationalities ? asCountries(d.nationalities) : undefined,
      workCountries: d.workCountries ? asWorkCountries(d.workCountries) : undefined,
      relocate: d.relocate,
      relocateCountries: d.relocateCountries ? asCountries(d.relocateCountries) : undefined,
      relocateWhen: d.relocateWhen,
      visaNeed: d.visaNeed,
      remoteAbroad: d.remoteAbroad,
      seniority: d.seniority,
      profession: d.profession === undefined ? undefined : d.profession || null,
      professionEsco: d.profession === "" || d.profession === null ? null : d.professionEsco,
      secondaryAreas: d.secondaryAreas ? asAreas(d.secondaryAreas) : undefined,
      educationLevel: d.educationLevel,
      situation: d.situation,
      searchingFor: d.searchingFor,
      minPay: d.minPay ? asMinPay(d.minPay) : undefined,
      noticePeriod: d.noticePeriod,
      schedules: d.schedules === null ? null : uniq(d.schedules),
      companySizes: uniq(d.companySizes),
      inclusiveHints: d.inclusiveHints,
    }).filter(([, v]) => v !== undefined),
  );
  // The hourly minimum also feeds the matching engine (minHourlyUsd) when it is in USD; "undisclosed" clears it.
  if (d.minPay) {
    const usd = hourlyUsd(asMinPay(d.minPay));
    if (usd !== undefined) data.minHourlyUsd = usd;
  }
  // Relocation countries only mean something with "countries"; "no" also clears when they would move.
  if (d.relocate && d.relocate !== "countries") data.relocateCountries = [];
  if (d.relocate === "no") data.relocateWhen = null;
  if (d.goals || d.goalMain !== undefined || d.workTypes) {
    const cur = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { goals: true, goal: true, goalMain: true, workTypes: true, workTypeMain: true } });
    const merged = { ...cur, ...data };
    if (d.goals || d.goalMain !== undefined) {
      const gs = goalsOf(merged);
      const keep = merged.goalMain && gs.includes(merged.goalMain as never) ? merged.goalMain : null;
      data.goalMain = gs.length > 1 ? keep : null;
      data.goal = mainGoal({ goals: gs, goalMain: data.goalMain });
    }
    if (d.workTypes) {
      const ws = asWorkTypes(merged.workTypes);
      if (!merged.workTypeMain || !ws.includes(merged.workTypeMain as never) || ws.length < 2) data.workTypeMain = null;
    }
  }
  await appDb().proProfile.upsert({ where: { accountId: account.id }, update: data, create: { accountId: account.id, ...data } });
  if (d.skills || d.skillsRemoved) await saveWizardSkills(account.id, d.skills ?? [], d.skillsRemoved ?? []);
  // No revalidatePath: only the wizard calls this, and the router refresh it would trigger puts back the step URL the
  // action started on (every App page is dynamic, so Hoje/Vagas read fresh data on the next visit).
  return { ok: true };
}

/**
 * Skills from the wizard (APP-546 C, every plan: they order the jobs). Adds the chips that are new (at most 10 in all on
 * the screen) and deletes only the saved skills the person removed there; skills the screen did not show (a CV list
 * longer than 10) and their levels, years and certificates stay as they are.
 */
async function saveWizardSkills(accountId: string, names: string[], removed: string[]) {
  const cur = await appDb().proSkill.findMany({ where: { accountId }, select: { id: true, name: true } });
  const key = (x: string) => x.trim().toLocaleLowerCase();
  // First spelling wins ("Figma" then "figma" keeps "Figma").
  const firsts = new Map<string, string>();
  for (const n of names) if (key(n) && !firsts.has(key(n))) firsts.set(key(n), n.trim().slice(0, SKILL_MAX_LEN));
  const wanted = [...firsts.values()].slice(0, MAX_WIZARD_SKILLS);
  const wantedKeys = new Set(wanted.map(key));
  const curKeys = new Set(cur.map((c) => key(c.name)));
  const gone = new Set(removed.map(key).filter((k) => !wantedKeys.has(k)));
  await appDb().$transaction([
    appDb().proSkill.deleteMany({ where: { accountId, id: { in: cur.filter((c) => gone.has(key(c.name))).map((c) => c.id) } } }),
    appDb().proSkill.createMany({ data: wanted.filter((n) => !curKeys.has(key(n))).map((name) => ({ accountId, name })) }),
  ]);
}

export type WizardJob = { slug: string; title: string; company: string };
/** One kind of work the person asked for: the fits they can apply to, and how many more need another visa or country. */
export type WizardKindCount = { kind: WorkType; count: number; elsewhere: number };
export type WizardResult = { count: number; /** V9 QA M6: how many of `count` are Worldwide roles. */ world: number; jobs: WizardJob[]; scored: boolean; kinds: WizardKindCount[]; main: WorkType | null; alerts: { can: boolean; frequency: "DAILY" | "WEEKLY" | "OFF" } };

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
  const [rows, world] = await Promise.all([
    allJobsForAccount(account.id, appLocale(locale), { scored: true, early: scored, world: true }),
    // APP-549 QA I3: the Worldwide part of the counts over the person's whole scope (the list keeps only its 80 best).
    worldFitsForWizard(account.id),
  ]);
  const fits = forYouCandidates(rows);
  const listed = (j: (typeof rows)[number]) => j.source !== "world";
  // APP-546 C · per kind: the same fits split by the role's kind (APP-547 facts, title heuristic when unstated), and the
  // fits the "Onde e como" answers rule out (other country or visa), said apart, never added in.
  const wanted = asWorkTypes(p.workTypes);
  const main = mainWorkType(p) ?? (wanted.length === 1 ? wanted[0] : null);
  const kindOf = (j: (typeof rows)[number]) => jobWorkTypes(j) ?? [];
  // QA M2: "+N noutro visto" uses the same base as the per-kind count (a role-matched job the ad does not rule out, of
  // that kind of work) and differs only in the "Onde e como" eligibility: the count is the fits of that kind, +N the jobs
  // that would be fits there with another visa or country. Jobs outside the person's roles are in neither.
  const outside = rows.filter((j) => j.matched && j.elig?.status !== "no" && j.fit?.eligible === false);
  const kinds = wanted.map((kind) => ({
    kind,
    count: fits.filter((j) => listed(j) && kindOf(j).includes(kind)).length + (world.byKind.get(kind)?.count ?? 0),
    elsewhere: outside.filter((j) => listed(j) && kindOf(j).includes(kind)).length + (world.byKind.get(kind)?.elsewhere ?? 0),
  }));
  const firstOfMain = main ? fits.filter((j) => kindOf(j).includes(main)) : fits;
  // The principal kind first; fewer than 3 of it → completed with the other fits (QA M1), never padded with non-fits.
  const top = [...firstOfMain, ...fits.filter((j) => !firstOfMain.includes(j))].slice(0, 3);
  const canAlerts = ent.can("alerts", "edit");
  const pref = canAlerts ? await appDb().jobAlertPref.findUnique({ where: { accountId: account.id }, select: { frequency: true } }) : null;
  const frequency = pref?.frequency === "DAILY" || pref?.frequency === "OFF" ? pref.frequency : "WEEKLY";
  return { count: fits.filter(listed).length + world.fits, world: world.fits, jobs: top.map((j) => ({ slug: j.slug, title: j.title, company: j.company })), scored, kinds, main, alerts: { can: canAlerts, frequency } };
}
