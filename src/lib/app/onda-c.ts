import type { AppSettings } from "./settings";

/**
 * Onda C (2026-12-13, audit AUDITORIA_GLOBALWORK_PRODUTO §4 + §8): activation and trust. Pure helpers, no database, no clock
 * of their own. Decisions (Pedro's poll 13/12): "3 jobs today" on screen for everyone, the daily e-mail stays Pro; activation
 * e-mails on days 0/1/3/5/7 only for the step still missing, with a way to stop them; no push yet (Onda F); pause 1–3 months;
 * refund stays 14 days; support signed "Pedro, fundador".
 */
export function ondaCOn(
  settings: Pick<AppSettings, "ondaC" | "ondaCPreview">,
  account: { email?: string | null } | null,
  opts: { env?: string } = {},
): boolean {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && process.env.SOJI_DEV_ONDA === "on") return true;
  if (settings.ondaC === "on") return true;
  if (settings.ondaC === "preview") {
    const email = account?.email?.trim().toLowerCase();
    return !!email && settings.ondaCPreview.includes(email);
  }
  return false;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** appLastSeenAt is written at most once an hour per account. */
export const SEEN_EVERY_MS = HOUR;
export const seenStale = (last: Date | null | undefined, now: Date) => !last || now.getTime() - last.getTime() >= SEEN_EVERY_MS;

// ── Activation e-mails ────────────────────────────────────────────────────────────────────────────────────────────────

export const ACT_DAYS = [0, 1, 3, 5, 7] as const;
export type ActDay = (typeof ACT_DAYS)[number];
export type ActStep = "cv" | "prep" | "alerts" | "apply";
export type ActState = { cv: boolean; prep: boolean; alerts: boolean; applied: boolean };

/** The one step the person still has to take, in the order that shows the product working fastest. Null = all done. */
export function nextStep(s: ActState): ActStep | null {
  if (!s.cv) return "cv";
  if (!s.prep) return "prep";
  if (!s.alerts) return "alerts";
  if (!s.applied) return "apply";
  return null;
}

/** Day 0 waits 2 hours (the wizard may still be open); the others go out on their day after sign-up. */
const ACT_DELAY: Record<ActDay, number> = { 0: 2 * HOUR, 1: DAY, 3: 3 * DAY, 5: 5 * DAY, 7: 7 * DAY };
/** A notice that missed its window by more than this is skipped (a cron outage never sends a stale "day 1" on day 4). */
const ACT_GRACE = DAY;

export const actKind = (d: ActDay) => `act_d${d}`;

/**
 * Which activation e-mail is due now, if any: the latest day whose time has come and that is still within its grace window,
 * not sent before, while a step is missing. Accounts older than 8 days get none.
 */
export function activationDue(createdAt: Date, now: Date, sent: ReadonlySet<string>, state: ActState): { day: ActDay; step: ActStep } | null {
  const step = nextStep(state);
  if (!step) return null;
  const age = now.getTime() - createdAt.getTime();
  for (const d of [...ACT_DAYS].reverse()) {
    const at = ACT_DELAY[d];
    if (age < at) continue;
    if (age > at + ACT_GRACE) return null;
    return sent.has(actKind(d)) ? null : { day: d, step };
  }
  return null;
}

// ── Follow-up e-mail ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Applications sent 7 to 14 days ago, still "applied" with no answer recorded: the ones worth a follow-up. */
export const FOLLOWUP_FROM_DAYS = 7;
export const FOLLOWUP_TO_DAYS = 14;
export type FollowupApp = { id: string; title: string; company: string; status: string; appliedAt: Date | null; updatedAt: Date };

export function followupApps<T extends FollowupApp>(apps: T[], now: Date, max = 3): T[] {
  const lo = now.getTime() - FOLLOWUP_TO_DAYS * DAY;
  const hi = now.getTime() - FOLLOWUP_FROM_DAYS * DAY;
  return apps
    .filter((a) => a.status === "APPLIED" && a.appliedAt && a.appliedAt.getTime() >= lo && a.appliedAt.getTime() <= hi && a.updatedAt.getTime() - a.appliedAt.getTime() < DAY)
    .sort((a, b) => a.appliedAt!.getTime() - b.appliedAt!.getTime())
    .slice(0, max);
}

/** ISO week of a date ("2026-W51"), so the follow-up e-mail goes out at most once a week. */
export function isoWeek(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / DAY + 1) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
}
export const followupKind = (now: Date) => `fu_${isoWeek(now)}`;

// ── Renewal notice, abandoned checkout ────────────────────────────────────────────────────────────────────────────────

export const RENEWAL_NOTICE_DAYS = 3;
/** "renew_2026-12-20": one notice per billing period, 3 days before it renews. Not when it is set to end or is paused. */
export function renewalDue(a: { plan: string; currentPeriodEnd: Date | null; cancelAtPeriodEnd?: boolean; pausedUntil?: Date | null }, now: Date): string | null {
  if (a.plan !== "ACTIVE" || !a.currentPeriodEnd || a.cancelAtPeriodEnd) return null;
  if (a.pausedUntil && a.pausedUntil > now) return null;
  const left = a.currentPeriodEnd.getTime() - now.getTime();
  if (left <= 0 || left > RENEWAL_NOTICE_DAYS * DAY) return null;
  return `renew_${a.currentPeriodEnd.toISOString().slice(0, 10)}`;
}

/** One abandoned-checkout e-mail per account, ever, one hour after the Stripe session expired. */
export const CHECKOUT_KIND = "ckout";
export const CHECKOUT_DELAY_MS = HOUR;

// ── "3 jobs today" ────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Three of the person's best fits for today. The strongest level comes first, always (a weak match never pushes out a strong
 * one); inside one level, new jobs (last 72 h) first, then a daily rotation, so Hoje changes every day when there are more
 * fits of that level than places. `rank` is the level (higher = stronger). Never a job outside the fits.
 */
export function todayThree<T extends { slug: string; createdAt?: string | null }>(fits: T[], now: Date, rank: (j: T) => number = () => 0, n = 3): T[] {
  if (fits.length <= n) return fits.slice();
  const day = Math.floor(now.getTime() / DAY);
  const fresh = (j: T) => !!j.createdAt && now.getTime() - new Date(j.createdAt).getTime() < 3 * DAY;
  const levels = [...new Set(fits.map(rank))].sort((a, b) => b - a);
  const pick: T[] = [];
  for (const lv of levels) {
    if (pick.length >= n) break;
    const group = fits.filter((j) => rank(j) === lv);
    const ordered = [...group.filter(fresh), ...(() => {
      const rest = group.filter((j) => !fresh(j));
      const start = rest.length ? (day * n) % rest.length : 0;
      return rest.map((_, i) => rest[(start + i) % rest.length]);
    })()];
    for (const j of ordered) if (pick.length < n) pick.push(j);
  }
  return pick;
}

// ── Pause ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const PAUSE_MONTHS = [1, 2, 3] as const;
export type PauseMonths = (typeof PAUSE_MONTHS)[number];
export const isPauseMonths = (v: unknown): v is PauseMonths => typeof v === "number" && (PAUSE_MONTHS as readonly number[]).includes(v);
/** The pause ends on the same day N months later (end of month clamps: 31/01 + 1 → 28/02). */
export function pauseEnd(now: Date, months: PauseMonths): Date {
  const d = new Date(now);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}
export const isPaused = (a: { pausedUntil?: Date | null }, now: Date) => !!a.pausedUntil && a.pausedUntil > now;

// ── Retention funnel (admin) ──────────────────────────────────────────────────────────────────────────────────────────

export type FunnelRow = { createdAt: Date; lastSeenAt: Date | null; profile: boolean; cv: boolean; prep: boolean; applied: boolean; alerts: boolean; checkout: boolean; paid: boolean };
export type Funnel = { accounts: number; profile: number; cv: number; prep: number; applied: number; alerts: number; back2: number; back7: number; eligible2: number; eligible7: number; checkout: number; paid: number };

/** Came back = seen again at least 1 (or 6) days after sign-up; only accounts old enough count in each denominator. */
export function funnel(rows: FunnelRow[], now: Date): Funnel {
  const f: Funnel = { accounts: rows.length, profile: 0, cv: 0, prep: 0, applied: 0, alerts: 0, back2: 0, back7: 0, eligible2: 0, eligible7: 0, checkout: 0, paid: 0 };
  for (const r of rows) {
    if (r.profile) f.profile++;
    if (r.cv) f.cv++;
    if (r.prep) f.prep++;
    if (r.applied) f.applied++;
    if (r.alerts) f.alerts++;
    if (r.checkout) f.checkout++;
    if (r.paid) f.paid++;
    const age = now.getTime() - r.createdAt.getTime();
    const back = r.lastSeenAt ? r.lastSeenAt.getTime() - r.createdAt.getTime() : -1;
    if (age >= 2 * DAY) {
      f.eligible2++;
      if (back >= DAY) f.back2++;
    }
    if (age >= 7 * DAY) {
      f.eligible7++;
      if (back >= 6 * DAY) f.back7++;
    }
  }
  return f;
}
