import { aiCreditState } from "@/lib/app/ai/quota";
import { getEntitlement } from "@/lib/app/entitlements";
import { PER_WEEK as INTERVIEWS_PER_WEEK } from "@/lib/app/interview/core";
import { appDb } from "@/lib/app/db";

/**
 * APP-143 · Per-account diagnostics for support: Market Match, CV AI and interview queues, human reviews, Academy and
 * notifications. States, attempts, technical IDs and a short error only: never CV content, answers, feedback, job lists or
 * notification text. The caller has already checked the account file capabilities.
 */
const DAY = 86_400_000;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
/** First line of an error, without addresses, so it can be pasted into an escalation. */
export const errorSummary = (e: string | null | undefined) => e ? e.split("\n")[0]!.replace(EMAIL, "[email]").slice(0, 120) : null;
const leaseExpired = (r: { status: string; leaseUntil: Date | null }, now: Date) => r.status === "CLAIMED" && !!r.leaseUntil && r.leaseUntil < now;
const monday = (now: Date) => {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
};

/** Round 9 · a suspected prompt injection (monitoring only): the snippet hash, never the text. */
const injectionOf = (report: unknown): string | null => {
  const inj = (report as { injection?: { suspected?: boolean; hash?: string } } | null)?.injection;
  return inj?.suspected ? (inj.hash ?? "?") : null;
};

export async function readModuleDiagnostics(accountId: string, now = new Date()) {
  const db = appDb();
  const week = monday(now);
  const [weekly, cvAi, cvAiWeek, interviews, interviewsWeek, reviews, progress, certificates, notifications, jobPreps] = await Promise.all([
    db.weeklyMatch.findMany({
      where: { accountId }, orderBy: { weekOf: "desc" }, take: 4,
      select: { id: true, weekOf: true, status: true, priority: true, attempts: true, claimedAt: true, leaseUntil: true, deliveredAt: true, emailedAt: true, lateNotifiedAt: true, error: true, jobs: true },
    }),
    db.aiCvRequest.findMany({
      where: { accountId }, orderBy: { createdAt: "desc" }, take: 5,
      select: { id: true, kind: true, targetLocale: true, status: true, attempts: true, leaseUntil: true, createdAt: true, finishedAt: true, error: true, redactions: true, report: true },
    }),
    // 2026-12-13: AI credits for every kind (job preparations + CV AI). The entitlement here is the account's own (a free
    // account's Onda B one-time credits are not resolved: support sees "none" for it).
    db.academyLearner.findUnique({ where: { id: accountId } }).then((a) => aiCreditState(accountId, getEntitlement(a, now), now, db)),
    db.interviewSim.findMany({
      where: { accountId, status: { not: "DRAFT" } }, orderBy: { createdAt: "desc" }, take: 5,
      select: { id: true, status: true, attempts: true, leaseUntil: true, submittedAt: true, doneAt: true, error: true },
    }),
    db.interviewSim.count({ where: { accountId, submittedAt: { gte: week } } }),
    db.humanReview.findMany({ where: { accountId }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, kind: true, via: true, status: true, createdAt: true, doneAt: true } }),
    db.academyProgress.count({ where: { learnerId: accountId, completedAt: { not: null } } }),
    db.academyCertificate.count({ where: { learnerId: accountId } }),
    db.appNotification.findMany({ where: { accountId }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, kind: true, readAt: true, createdAt: true } }),
    // APP-556 round 3 · job preparations with how many contact details were removed from what went to the AI.
    db.jobPrep.findMany({ where: { accountId }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, kind: true, status: true, attempts: true, leaseUntil: true, createdAt: true, finishedAt: true, error: true, redactions: true, report: true } }),
  ]);
  return {
    weekly: weekly.map(({ jobs, error, ...w }) => {
      const due = new Date(w.weekOf.getTime() + DAY); // delivered on the Monday; late from Tuesday
      return {
        ...w, items: Array.isArray(jobs) ? jobs.length : 0, error: errorSummary(error), stuck: leaseExpired(w, now),
        late: !["DELIVERED", "SKIPPED"].includes(w.status) && now > due, noticeSent: !!w.emailedAt || !!w.lateNotifiedAt,
      };
    }),
    // `quota`/`usedThisWeek` keep their names for the admin UI; they are the plan's credits of the period and what was used.
    cvAi: { quota: cvAiWeek.limit, usedThisWeek: cvAiWeek.used, pool: true, credits: { plan: cvAiWeek.plan, period: cvAiWeek.period, limit: cvAiWeek.limit, used: cvAiWeek.used, left: cvAiWeek.left, extra: cvAiWeek.extra, resetsOn: cvAiWeek.resetsOn }, rows: cvAi.map(({ error, report, ...r }) => ({ ...r, error: errorSummary(error), stuck: leaseExpired(r, now), injection: injectionOf(report) })) },
    interviews: { quota: INTERVIEWS_PER_WEEK, usedThisWeek: interviewsWeek, rows: interviews.map(({ error, ...r }) => ({ ...r, error: errorSummary(error), stuck: leaseExpired(r, now) })) },
    jobPreps: jobPreps.map(({ error, report, ...r }) => ({ ...r, error: errorSummary(error), stuck: r.status === "RUNNING" && !!r.leaseUntil && r.leaseUntil < now, injection: injectionOf(report) })),
    reviews,
    academy: { modulesDone: progress, certificates },
    notifications,
  };
}
