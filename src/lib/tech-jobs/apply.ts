import { prisma } from "@/lib/prisma";
import { TECH_LIMITS } from "./settings";
import { lisbonWeekKey } from "./week";

export type Applicant = { kind: "pro" } | { kind: "free"; accountId: string } | { kind: "anon"; anonKey: string | null };

export type ApplyState = {
  /** Distinct roles applied to this week before this click. */
  used: number;
  /** null = unlimited. */
  limit: number | null;
  /** Same role again this week: never counts twice. */
  repeat: boolean;
  /** The counter is on, the person is past the limit and has not chosen to continue: show the one screen first. */
  showLimit: boolean;
};

/** Pure rule (spec §15): soft limit, never a block; Pro (incl. trial and offered PRO) is unlimited. */
export function applyState(kind: Applicant["kind"], used: number, repeat: boolean, limitOn: boolean, confirmed: boolean): ApplyState {
  const limit = kind === "pro" ? null : TECH_LIMITS[kind];
  const showLimit = limitOn && limit !== null && !repeat && used >= limit && !confirmed;
  return { used, limit, repeat, showLimit };
}

function whereFor(a: Applicant) {
  if (a.kind === "free") return { accountId: a.accountId };
  if (a.kind === "anon" && a.anonKey) return { anonKey: a.anonKey };
  return null;
}

/** Reads this week's count for the person and, unless the screen must be shown first, records the click. */
export async function registerApply(jobId: string, a: Applicant, opts: { limitOn: boolean; confirmed: boolean; accountId?: string | null; now?: Date }) {
  const weekKey = lisbonWeekKey(opts.now);
  const who = whereFor(a);
  let used = 0;
  let repeat = false;
  if (who) {
    const rows = await prisma.techJobApply.findMany({ where: { ...who, weekKey }, select: { jobId: true }, distinct: ["jobId"] });
    used = rows.length;
    repeat = rows.some((r) => r.jobId === jobId);
  }
  const state = applyState(a.kind, used, repeat, opts.limitOn, opts.confirmed);
  if (!state.showLimit && !repeat) {
    await prisma.techJobApply.create({
      data: {
        jobId, weekKey,
        accountId: opts.accountId ?? (a.kind === "free" ? a.accountId : null),
        anonKey: a.kind === "anon" ? a.anonKey : null,
      },
    });
  }
  return state;
}

/** After sign-up, the clicks made in this browser this week count for the new account (spec §7). */
export async function adoptAnonApplies(anonKey: string, accountId: string, now = new Date()) {
  return prisma.techJobApply.updateMany({ where: { anonKey, accountId: null, weekKey: lisbonWeekKey(now) }, data: { accountId } });
}
