"use server";

import { z } from "zod";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { getSlimActiveJobs } from "@/lib/jobs";
import { ROLE_CATEGORIES } from "@/lib/cv/match";
import { ROLE_TYPES } from "@/lib/cv/constants";
import { appLocale } from "@/lib/app/copy";
import { AVI_MISSION_SIZE, draftWorthImporting, interestedSlugs, parseDraft, pickMissionJobs, type AviWhy } from "@/lib/app/avi/flow";
import { saveProfileSection } from "@/app/actions/app-profile";
import { saveWizardAnswers } from "@/app/actions/app-onboarding";
import { setWeeklyGoal } from "@/app/actions/app-gamification";
import { createApplication } from "@/app/actions/app-applications";

/**
 * Avi · fase 1 "Primeiro voo" (docs/AVI_FASE1_PRIMEIRO_VOO.md). Two actions:
 * - `aviMission`: PUBLIC (no account). Only reads the cached public catalogue (getSlimActiveJobs, 5 minutes, shared), never
 *   the Worldwide pool nor the account match engine, so an anonymous visitor costs one cached read.
 * - `importAviDraft`: signed in. Brings the browser draft into the account once, through the existing actions (same
 *   validation, same tables, same game events).
 */

const aviOn = async () => process.env.NODE_ENV === "development" || (await getAppSettings().catch(() => null))?.aviOnboarding === true;

const rolesSchema = z.array(z.enum(ROLE_TYPES)).min(1).max(ROLE_TYPES.length);

export type AviMissionJob = { slug: string; title: string; company: string; location: string; remote: boolean };
export type AviMission = { count: number; jobs: AviMissionJob[] };

export async function aviMission(locale: string, roles: unknown): Promise<AviMission | null> {
  if (!(await aviOn())) return null;
  const r = rolesSchema.safeParse(roles);
  if (!r.success) return null;
  const cats = new Set(r.data.flatMap((role) => ROLE_CATEGORIES[role]));
  const all = await getSlimActiveJobs(appLocale(locale));
  const { count, jobs } = pickMissionJobs(all, cats, AVI_MISSION_SIZE);
  // Nothing fits today: the newest public roles, so the mission still has something real to show.
  const list = jobs.length ? jobs : all.slice(0, AVI_MISSION_SIZE);
  return {
    count,
    jobs: list.map((j) => ({ slug: j.slug, title: (j.translation?.title ?? j.enTitle).slice(0, 140), company: j.company.slice(0, 80), location: j.location.slice(0, 80), remote: j.remote })),
  };
}

/** Avi "porquê" → the profile wizard's goals (APP-546). "remote" has no goal of its own: workplaces carry it. */
const WHY_TO_GOAL: Record<AviWhy, string | null> = { first_job: "first", change_area: "switch", earn_more: "grow", remote: null, move_abroad: "abroad", extra_income: "extra" };

export type AviImport = { ok: true; saved: number; wantsPro: boolean } | { ok: false; error: "signed_out" | "off" | "invalid" };

export async function importAviDraft(raw: unknown): Promise<AviImport> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!(await aviOn())) return { ok: false, error: "off" };
  const d = parseDraft(raw);
  if (!draftWorthImporting(d)) return { ok: false, error: "invalid" };

  if (d.country) await saveProfileSection("eligibility", { country: d.country }, { quiet: true });
  await saveProfileSection("preferences", { targetRoles: d.roles }, { quiet: true });
  const goals = [...new Set(d.why.map((w) => WHY_TO_GOAL[w]).filter((g): g is string => !!g))];
  const remote = d.why.includes("remote") || d.goal === "remote_general" || d.goal === "ai_training";
  await saveWizardAnswers({ ...(goals.length ? { goals } : {}), ...(remote ? { workplaces: ["REMOTE"] } : {}), ...(d.country ? { workCountries: [d.country] } : {}) });
  // Weekly goal: written only when the game is on for this account (setWeeklyGoal refuses otherwise, nothing else changes).
  if (d.weekly) await setWeeklyGoal(d.weekly).catch(() => null);

  let saved = 0;
  for (const slug of interestedSlugs(d).slice(0, AVI_MISSION_SIZE)) {
    const r = await createApplication({ jobSlug: slug, status: "SAVED", source: "SITE" }).catch(() => null);
    if (r?.ok) saved++;
  }
  return { ok: true, saved, wantsPro: d.wantsPro };
}
