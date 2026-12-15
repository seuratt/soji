"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appSettingsCached, gameView } from "@/lib/app/gamification/service";
import { appDb } from "@/lib/app/db";
import { comboOf, pathPlace, type ComboKey } from "@/lib/app/avi/lesson";

export type LessonResult = {
  /** XP this application gave (game ledger "apply" row); null while the game is off or nothing was recorded. */
  xp: number | null;
  combo: { count: number; items: { key: ComboKey; done: boolean }[] };
  place: ReturnType<typeof pathPlace>;
};

/** On only with the switch (development always, like the other Avi phases). */
const lessonOn = async () => process.env.NODE_ENV === "development" || (await appSettingsCached().catch(() => null))?.aviLesson === true;

/**
 * Avi fase 3 · the ceremony's numbers for the application of `slug` (docs/AVI_FASE3_LICAO.md). READ ONLY, signed in, the
 * person's own application only. Null when the switch is off or there is no applied application for that job.
 */
export async function applyLesson(slug: unknown): Promise<LessonResult | null> {
  if (typeof slug !== "string" || !slug || slug.length > 200) return null;
  if (!(await lessonOn())) return null;
  const { account } = await currentAccess();
  if (!account) return null;
  const db = appDb();
  const app = await db.proApplication.findFirst({
    where: { accountId: account.id, jobSlug: slug, appliedAt: { not: null } },
    orderBy: { appliedAt: "desc" },
    select: { id: true, cvVersionId: true, cvChoice: true, listingOpenedAt: true },
  });
  if (!app) return null;
  const [event, prep, applied, game] = await Promise.all([
    db.proGameEvent.findUnique({ where: { accountId_kind_ref: { accountId: account.id, kind: "apply", ref: app.id } }, select: { xp: true, quality: true } }),
    db.jobPrep.findFirst({ where: { accountId: account.id, jobRef: slug, status: "READY" }, select: { id: true } }),
    db.proApplication.count({ where: { accountId: account.id, appliedAt: { not: null } } }),
    gameView(account.id, account.email, account.timezone, "/app").catch(() => null),
  ]);
  const combo = comboOf({
    cv: app.cvChoice === "version" || app.cvChoice === "file" || !!app.cvVersionId,
    prepared: !!prep,
    opened: !!app.listingOpenedAt,
    // With the game off there is no ledger row: an applied application counts as confirmed (it was marked by the person).
    confirmed: event ? event.quality === 1 : true,
  });
  return { xp: event ? event.xp : null, combo, place: pathPlace(applied, game ? { done: game.week.done, goal: game.week.goal } : null) };
}
