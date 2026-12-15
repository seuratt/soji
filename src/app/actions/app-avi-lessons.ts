"use server";

import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appSettingsCached, gameRecord, gameSwitchOn } from "@/lib/app/gamification/service";
import { dayIn, LESSONS_PER_DAY, XP_RULES } from "@/lib/app/gamification/engine";
import { appDb } from "@/lib/app/db";
import { lessonById } from "@/lib/app/avi/lessons-content";
import { pathOn } from "@/lib/app/avi/path-server";

/** `xp` null = the game is off (no XP line); 0 = today's lesson XP was already given. */
export type CompleteLessonResult = { ok: true; xp: number | null; first: boolean } | { ok: false; error: "signed_out" | "off" | "invalid" };

/**
 * Avi fase 4 · a micro-lesson was finished (docs/AVI_FASE4_MICROLICOES.md). Two separate records:
 * - "lesson_done" (ref = lesson id, xp 0): the path node, kept even while the game is off; unique, so a review never adds one.
 * - the game's "lesson" row: 10 XP, at most 1 a day (atomic cap in gameRecord), bonus tier (never the league or the weekly
 *   goal), keeps the streak day active. Only while the game switch is on; the ref carries the time so a review on a later
 *   day can count again.
 * The player has no "fail": every lesson ends after the last right answer, so finishing is the only thing recorded.
 */
export async function completeLesson(id: unknown): Promise<CompleteLessonResult> {
  const lesson = lessonById(id);
  if (!lesson) return { ok: false, error: "invalid" };
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const settings = await appSettingsCached();
  if (!pathOn(settings)) return { ok: false, error: "off" };
  const now = new Date();
  const done = await appDb().proGameEvent.createMany({
    data: [{ accountId: account.id, kind: "lesson_done", ref: lesson.id, day: dayIn(account.timezone, now), xp: 0, tier: "meta" }],
    skipDuplicates: true,
  });
  const gameOn = await gameSwitchOn(account, settings).catch(() => false);
  const rec =
    gameOn &&
    (await gameRecord(
      { kind: "lesson", ref: `${lesson.id}:${now.toISOString()}`, xp: XP_RULES.lesson.xp, quality: 0, leagueXp: 0, cap: { kinds: ["lesson"], max: LESSONS_PER_DAY } },
      { account, settings },
    ).catch(() => false as const));
  revalidatePath("/", "layout");
  return { ok: true, xp: !gameOn ? null : rec ? XP_RULES.lesson.xp : 0, first: done.count > 0 };
}
