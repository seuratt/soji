import "server-only";
import { cache } from "react";
import { appDb } from "@/lib/app/db";
import { setupDone } from "@/lib/app/profile-wizard";
import { appSettingsCached, type GameData } from "@/lib/app/gamification/service";
import { weekOf } from "@/lib/app/gamification/engine";
import type { AppSettings } from "@/lib/app/settings";
import { buildPath, chestCreditRef, lisbonMonthStart, type PathFacts, type PathView } from "./path";

/**
 * Avi fase 2 · the path's facts for one account (docs/AVI_FASE2_CAMINHO.md). READ ONLY: Hoje never writes (APP-554 rule).
 * Nine small indexed reads, each capped (take 5 / first row), once per request (React cache).
 */

/** Statuses that mean the person recorded an answer (a test, an interview, an offer, a no or no reply). */
const ANSWERS = ["TEST", "INTERVIEW", "OFFER", "REJECTED", "NO_REPLY"];
/** Interview practices handed in (a DRAFT was only opened). */
const PRACTICED = ["QUEUED", "CLAIMED", "DONE"];

export const pathOn = (s: AppSettings | null | undefined) => process.env.NODE_ENV === "development" || s?.aviPath === true;

type PathAccount = { id: string; wizardAt?: string | null; wizardStep?: number | null; onboardingStep: number };

export type PathDb = ReturnType<typeof appDb>;

export async function pathFacts(account: PathAccount, game: Pick<GameData, "today" | "week"> | null, settings: AppSettings, db: PathDb = appDb()): Promise<PathFacts> {
  const id = account.id;
  const [cvFile, cvVersion, saves, applied, followups, answer, practice, opened] = await Promise.all([
    db.proCvFile.findUnique({ where: { accountId: id }, select: { createdAt: true } }),
    db.cvVersion.findFirst({ where: { accountId: id }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    db.proApplication.findMany({ where: { accountId: id }, orderBy: { createdAt: "asc" }, take: 5, select: { createdAt: true } }),
    db.proApplication.findMany({ where: { accountId: id, appliedAt: { not: null } }, orderBy: { appliedAt: "asc" }, take: 5, select: { appliedAt: true } }),
    db.proGameEvent.findMany({ where: { accountId: id, kind: "followup" }, orderBy: { createdAt: "asc" }, take: 3, select: { createdAt: true } }),
    // ProApplicationEvent has no relation to the account: the applications that left "Guardada" first (capped), then their events.
    db.proApplication
      .findMany({ where: { accountId: id, appliedAt: { not: null } }, select: { id: true }, take: 500 })
      .then((apps) => (apps.length ? db.proApplicationEvent.findFirst({ where: { applicationId: { in: apps.map((a) => a.id) }, to: { in: ANSWERS } }, orderBy: { at: "asc" }, select: { at: true } }) : null)),
    settings.interviewEnabled
      ? db.interviewSim.findFirst({ where: { accountId: id, status: { in: PRACTICED } }, orderBy: { createdAt: "asc" }, select: { createdAt: true } })
      : Promise.resolve(null),
    // Opened chests and (fase 4) micro-lessons done, one read.
    db.proGameEvent.findMany({ where: { accountId: id, kind: { in: ["path_chest", "lesson_done"] } }, orderBy: { createdAt: "asc" }, select: { kind: true, ref: true, createdAt: true }, take: 200 }),
  ]);
  const cvAt = [cvFile?.createdAt, cvVersion?.createdAt].filter((d): d is Date => !!d).sort((a, b) => +a - +b)[0] ?? null;
  const today = game?.today ?? new Date().toISOString().slice(0, 10);
  return {
    profileDone: setupDone({ wizardAt: account.wizardAt ?? null, wizardStep: account.wizardStep ?? 0, onboardingStep: account.onboardingStep }),
    cvAt,
    saves: saves.map((r) => r.createdAt),
    applied: applied.map((r) => r.appliedAt!).filter(Boolean),
    followups: followups.map((r) => r.createdAt),
    answerAt: answer?.at ?? null,
    practiceAt: practice?.createdAt ?? null,
    practiceOn: settings.interviewEnabled,
    week: { key: weekOf(today), goal: game?.week.goal ?? 3, done: game?.week.done ?? 0 },
    since: settings.aviPathSince,
    opened: new Set(opened.filter((r) => r.kind === "path_chest").map((r) => r.ref)),
    lessons: new Map(opened.filter((r) => r.kind === "lesson_done").map((r) => [r.ref, r.createdAt] as const)),
  };
}

/** The path for Hoje, or null while the switch is off. Cached per request (the chest action reads its own fresh copy). */
export const pathView = cache(async (account: PathAccount, game: Pick<GameData, "today" | "week"> | null): Promise<PathView | null> => {
  const settings = await appSettingsCached();
  if (!pathOn(settings)) return null;
  return buildPath(await pathFacts(account, game, settings));
});

/** Path credits already given this month (Lisbon), for the "x of 5 this month" line and the cap. */
export async function pathCreditsThisMonth(accountId: string, now = new Date(), db = appDb()): Promise<number> {
  const rows = await db.proCredit.findMany({
    where: { accountId, kind: "AI_CREDIT", qty: { gt: 0 }, ref: { startsWith: chestCreditRef("") }, createdAt: { gte: lisbonMonthStart(now) } },
    select: { qty: true },
  });
  return rows.reduce((s, r) => s + r.qty, 0);
}

/** Fase 4 · whether a micro-lesson gave its daily XP on `day` (the strip's "Lição do dia" shows it as done). */
export async function lessonDoneOn(accountId: string, day: string, db = appDb()): Promise<boolean> {
  return !!(await db.proGameEvent.findFirst({ where: { accountId, kind: "lesson", day }, select: { id: true } }));
}

