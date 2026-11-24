import { getEntitlement, type AccountLike } from "@/lib/app/entitlements";

/**
 * Who may read what. Pure functions, so the rule that paid content never leaves the server unpaid is tested on its own.
 * A step is open when: the learner paid (and was not refunded), or the step is a free sample, or the whole module is free.
 * SOJI App (APP-230, decision D10): an active subscription (trial included) also opens the paid course while it lasts.
 * Certificates already issued stay valid after the subscription ends (they live in their own table).
 */
export type Learner = ({ paidAt: Date | null; refundedAt: Date | null } & Partial<AccountLike>) | null;

const subscribed = (l: NonNullable<Learner>) =>
  typeof l.plan === "string" &&
  getEntitlement(
    { plan: l.plan, trialEndsAt: l.trialEndsAt ?? null, trialUsedAt: l.trialUsedAt ?? null, currentPeriodEnd: l.currentPeriodEnd ?? null, cvChecksMonth: null, cvChecksUsed: 0, proGrantEndsAt: l.proGrantEndsAt ?? null },
    new Date(),
  ).can("academy", "view");

export const hasPaid = (l: Learner) => !!l && ((!!l.paidAt && !l.refundedAt) || subscribed(l));
/** Bought the course on its own (not through the subscription): used for refunds and the checkout page wording. */
export const boughtCourse = (l: Learner) => !!l && !!l.paidAt && !l.refundedAt;

export function stepAccess(opts: { learner: Learner; moduleFree: boolean; stepFree: boolean }): "open" | "locked" {
  return opts.moduleFree || opts.stepFree || hasPaid(opts.learner) ? "open" : "locked";
}

export type ModuleLike = { id: string; order: number; published: boolean; steps: { id: string; order: number }[] };

/** The first step not yet done, in module and step order. null when everything published is done. */
export function nextStep(modules: ModuleLike[], done: Set<string>): { moduleId: string; stepId: string } | null {
  for (const m of [...modules].filter((x) => x.published).sort((a, b) => a.order - b.order)) {
    for (const s of [...m.steps].sort((a, b) => a.order - b.order)) if (!done.has(s.id)) return { moduleId: m.id, stepId: s.id };
  }
  return null;
}

/** A module is done when all its steps are done (the last step is the quiz, passed at 70%). */
export const moduleDone = (m: ModuleLike, done: Set<string>) => m.steps.length > 0 && m.steps.every((s) => done.has(s.id));

/** The exam opens only when every published module is done and the learner has paid. */
export function canTakeExam(modules: ModuleLike[], done: Set<string>, learner: Learner): boolean {
  const published = modules.filter((m) => m.published);
  return hasPaid(learner) && published.length > 0 && published.every((m) => moduleDone(m, done));
}

export const QUIZ_PASS_PERCENT = 70;
export const EXAM = { questions: 30, minutes: 45, passPercent: 75, maxAttempts: 2 } as const;

/** `true` when the date is in the past. A named helper so render code does not call the clock directly. */
export const isPast = (d: Date) => d.getTime() < Date.now();

/** A date `hours` ago, computed outside render code. */
export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
