import { APPLICATION_STATUSES, type ApplicationStatus } from "./profile-schema";

/**
 * Rules of the applications board (spec §7.4, APP-070). Pure, so the reminder logic is tested on its own.
 * The 7-day reminder (D, "lembrete aos 7 dias") runs only while the status is APPLIED.
 */
export const REMIND_AFTER_DAYS = 7;
const DAY = 86_400_000;

export const isStatus = (v: unknown): v is ApplicationStatus => typeof v === "string" && (APPLICATION_STATUSES as readonly string[]).includes(v);

/** Stages shown in the funnel, in order (the rest are closed outcomes). */
export const FUNNEL: ApplicationStatus[] = ["APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING"];
export const CLOSED: ApplicationStatus[] = ["REJECTED", "NO_REPLY", "WITHDRAWN"];

type Current = { status: string; appliedAt: Date | null };
export type StatusPatch = {
  status: ApplicationStatus;
  lastChangeAt: Date;
  appliedAt?: Date;
  remindAt: Date | null;
  remindSentAt?: null;
};

/** What changes when an application moves to `to`. Returns null when nothing changes. */
export function statusPatch(cur: Current, to: ApplicationStatus, now: Date): StatusPatch | null {
  if (cur.status === to) return null;
  if (to === "APPLIED") {
    const appliedAt = cur.appliedAt ?? now;
    return { status: to, lastChangeAt: now, appliedAt, remindAt: new Date(appliedAt.getTime() + REMIND_AFTER_DAYS * DAY), remindSentAt: null };
  }
  // Moving past SAVED to any later stage also counts as having applied, so the date is not lost.
  const appliedAt = !cur.appliedAt && to !== "SAVED" && to !== "WITHDRAWN" ? now : undefined;
  return { status: to, lastChangeAt: now, ...(appliedAt ? { appliedAt } : {}), remindAt: null };
}

/** Postpone the reminder by another 7 days (button "adiar" in the reminder). */
export const snoozeUntil = (now: Date) => new Date(now.getTime() + REMIND_AFTER_DAYS * DAY);

/** http(s) only, trimmed, at most 500 characters; anything else is rejected. */
export function cleanExternalUrl(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v || v.length > 500) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Counts per funnel stage for PipelineBar: each application counts once, at its current status. */
export function funnelCounts(rows: { status: string }[]) {
  const counts = Object.fromEntries(FUNNEL.map((s) => [s, 0])) as Record<ApplicationStatus, number>;
  for (const r of rows) if ((FUNNEL as string[]).includes(r.status)) counts[r.status as ApplicationStatus]++;
  return FUNNEL.map((s) => ({ key: s, count: counts[s] }));
}

/** A reply is evidenced by a recorded employer outcome, including one reached before withdrawal. */
export const REPLY_STAGES = ["TEST", "INTERVIEW", "OFFER", "WORKING", "REJECTED"];

type ResponseRow = { id: string; status: string; appliedAt: Date | null; remindAt: Date | null; remindSentAt: Date | null };

export function responseSummary<T extends ResponseRow>(rows: T[], previousReplies: ReadonlySet<string>) {
  let sent = 0;
  let replied = 0;
  let unknown = 0;
  let markedNoReply = 0;
  const followUps: T[] = [];
  for (const row of rows) {
    const hasReply = REPLY_STAGES.includes(row.status) || previousReplies.has(row.id);
    if (!hasReply && !row.appliedAt && (row.status === "SAVED" || row.status === "WITHDRAWN")) continue;
    sent++;
    if (hasReply) replied++;
    else if (row.status === "NO_REPLY") markedNoReply++;
    else {
      unknown++;
      if (row.status === "APPLIED" && row.remindAt && !row.remindSentAt) followUps.push(row);
    }
  }
  return { sent, replied, unknown, markedNoReply, followUps };
}
