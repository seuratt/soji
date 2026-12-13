/**
 * App v3 · dock and AI status rings (Pedro, 2026-12-13: "faz os separadores, o dock e os anéis da IA"). What the shell
 * shows as "alive": AI work in the queue or running (preparations, CV with AI) and what finished in the last 24 hours.
 * Pure summary so it is unit tested; the server action reads the rows.
 */
export type ActivityRow = { status: string; createdAt: Date };

export type ShellActivity = {
  /** Job preparations: running (QUEUED / RUNNING) and READY in the last 24 h. */
  prep: { running: number; ready: number };
  /** CV with AI (review, language, create): running (QUEUED / CLAIMED) and READY in the last 24 h. */
  cv: { running: number; ready: number };
};

export const ACTIVITY_READY_MS = 24 * 3600_000;
/** Poll while something runs (the ring moves), slower when idle. */
export const ACTIVITY_POLL_BUSY_MS = 15_000;
export const ACTIVITY_POLL_IDLE_MS = 120_000;

const RUNNING = new Set(["QUEUED", "RUNNING", "CLAIMED"]);

export function summarize(rows: ActivityRow[], now: Date): { running: number; ready: number } {
  let running = 0;
  let ready = 0;
  for (const r of rows) {
    if (RUNNING.has(r.status)) running++;
    else if (r.status === "READY" && now.getTime() - r.createdAt.getTime() < ACTIVITY_READY_MS) ready++;
  }
  return { running, ready };
}

export const busy = (a: ShellActivity | null) => !!a && a.prep.running + a.cv.running > 0;
