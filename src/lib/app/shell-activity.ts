/**
 * App v3 · dock and AI status rings (Pedro, 2026-12-13: "faz os separadores, o dock e os anéis da IA"). What the shell
 * shows as "alive": AI work in the queue or running (preparations, CV with AI) and what finished in the last 24 hours.
 * Pure summary so it is unit tested; the server action reads the rows.
 */
export type ActivityRow = { status: string; createdAt: Date };

export type ActivityCount = { running: number; ready: number; /** FAILED in the last 24 h: the person can try again. */ needs: number };

export type ShellActivity = {
  /** Job preparations: running (QUEUED / RUNNING), READY and FAILED ("needs you": try again) in the last 24 h. */
  prep: ActivityCount;
  /** CV with AI (review, language, create): running (QUEUED / CLAIMED), READY and FAILED in the last 24 h. */
  cv: ActivityCount;
};

export const ACTIVITY_READY_MS = 24 * 3600_000;
/** Poll while something runs (the ring moves), slower when idle. */
export const ACTIVITY_POLL_BUSY_MS = 15_000;
export const ACTIVITY_POLL_IDLE_MS = 120_000;

const RUNNING = new Set(["QUEUED", "RUNNING", "CLAIMED"]);

export function summarize(rows: ActivityRow[], now: Date): ActivityCount {
  let running = 0;
  let ready = 0;
  let needs = 0;
  for (const r of rows) {
    const recent = now.getTime() - r.createdAt.getTime() < ACTIVITY_READY_MS;
    if (RUNNING.has(r.status)) running++;
    else if (r.status === "READY" && recent) ready++;
    else if (r.status === "FAILED" && recent) needs++;
  }
  return { running, ready, needs };
}

/** Dock mascot (Pedro, 2026-12-13): thinking while AI runs, celebrating for a moment when work finishes, asleep otherwise. */
export type DockMood = "pensar" | "celebrar" | "dormir";
export function dockMood(a: ShellActivity | null, celebrating: boolean): DockMood {
  if (busy(a)) return "pensar";
  return celebrating ? "celebrar" : "dormir";
}

/** Work just finished: fewer running and more ready than the previous poll. */
export function justFinished(prev: ShellActivity | null, next: ShellActivity | null): boolean {
  if (!prev || !next) return false;
  const run = (x: ShellActivity) => x.prep.running + x.cv.running;
  const done = (x: ShellActivity) => x.prep.ready + x.cv.ready;
  return run(next) < run(prev) && done(next) > done(prev);
}

/** The three activity groups, in order, with the mascot pose each shows; empty groups are left out. */
export type ActivityGroup = { id: "needs" | "working" | "ready"; pose: "lembrar" | "pensar" | "celebrar"; prep: number; cv: number };
export function activityGroups(a: ShellActivity | null): ActivityGroup[] {
  if (!a) return [];
  const all: ActivityGroup[] = [
    { id: "needs", pose: "lembrar", prep: a.prep.needs, cv: a.cv.needs },
    { id: "working", pose: "pensar", prep: a.prep.running, cv: a.cv.running },
    { id: "ready", pose: "celebrar", prep: a.prep.ready, cv: a.cv.ready },
  ];
  return all.filter((g) => g.prep + g.cv > 0);
}

/** Dock badge: everything that is running, ready or waiting for the person. */
export const activityCount = (a: ShellActivity | null) => (a ? a.prep.running + a.prep.ready + a.prep.needs + a.cv.running + a.cv.ready + a.cv.needs : 0);

export const busy = (a: ShellActivity | null) => !!a && a.prep.running + a.cv.running > 0;
