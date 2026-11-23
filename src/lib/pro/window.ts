/**
 * Founder window after the free week (spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 §5). Pure: no database, no clock.
 *
 * A founder (confirmed list row with a group, not forfeited) whose 7 free days end has 3 more days to activate a subscription and keep
 * the group price for good. During those days the app is read-only (DEC-13). After them the seat is forfeited: it is not handed to
 * anyone else (DEC-10) and the person, if they come back, pays the price of the group open at that moment.
 */
export const DAY_MS = 86_400_000;
export const WINDOW_MS = 3 * DAY_MS;
export const SOON_MS = 2 * DAY_MS;
/** An e-mail more than this late is skipped (the next one says the same, fresher). The forfeit is always recorded. */
export const LATE_MS = DAY_MS;

export type NoticeKind = "trial_ends_soon" | "trial_ended" | "window_day1" | "window_day2" | "window_day3" | "window_forfeit";
export const founderWindowNotices: NoticeKind[] = ["window_day1", "window_day2", "window_day3", "window_forfeit"];
export const NOTICE_KINDS: NoticeKind[] = ["trial_ends_soon", "trial_ended", ...founderWindowNotices];

export type WindowAccount = { plan: string; trialEndsAt: Date | null; founderWindowEndsAt?: Date | null };
export type FounderRow = { wave: number | null; seat?: number | null; confirmedAt: Date | null; forfeitedAt: Date | null } | null | undefined;

const PAID = new Set(["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"]);

/** A row that still holds a founder seat (group 1 or 2). */
export const holdsSeat = (row: FounderRow) => !!row?.confirmedAt && !!row.wave && !row.forfeitedAt;

/** A confirmed founder receives a window, including when confirmation follows the trial. */
export const windowBinds = holdsSeat;

/** A late confirmation reserves the price, while admission still requires available capacity. */
export const retainsOperationalSeat = (row: FounderRow, trialEnd: number) =>
  holdsSeat(row) && row!.confirmedAt!.getTime() < trialEnd + WINDOW_MS;

export type WindowState =
  | { kind: "none" }
  | { kind: "paid" }
  | { kind: "trial"; endsAt: Date }
  | { kind: "window"; day: 1 | 2 | 3; endsAt: Date }
  | { kind: "awaiting_notice" }
  | { kind: "closing" }
  | { kind: "ended" }
  | { kind: "forfeited" };

export function windowState(acc: WindowAccount, row: FounderRow, now: Date): WindowState {
  if (PAID.has(acc.plan)) return { kind: "paid" };
  if (row?.forfeitedAt) return { kind: "forfeited" };
  if (acc.plan !== "TRIAL" || !acc.trialEndsAt) return { kind: "none" };
  const end = acc.trialEndsAt.getTime();
  const t = now.getTime();
  if (t < end) return { kind: "trial", endsAt: acc.trialEndsAt };
  if (!windowBinds(row)) return { kind: "ended" };
  const deadline = acc.founderWindowEndsAt;
  if (!deadline) return { kind: "awaiting_notice" };
  if (t >= deadline.getTime()) return { kind: "closing" };
  const day = 4 - Math.min(3, Math.ceil((deadline.getTime() - t) / DAY_MS));
  return { kind: "window", day: day as 1 | 2 | 3, endsAt: deadline };
}

/** Whether the founder price still applies to this account now (holds a seat and is not past the window). */
export function keepsGroupPrice(acc: WindowAccount, row: FounderRow, now: Date) {
  if (!holdsSeat(row)) return false;
  const { kind } = windowState(acc, row, now);
  return kind !== "forfeited" && kind !== "closing";
}

export type DueNotice = { kind: NoticeKind; dueAt: Date };

/** Every notice whose time has come for this account (already sent ones are filtered by the caller through TrialNotice). */
export function noticesDue(acc: WindowAccount, row: FounderRow, now: Date): DueNotice[] {
  if (acc.plan !== "TRIAL" || !acc.trialEndsAt) return [];
  const end = acc.trialEndsAt.getTime();
  // A seat released by this same window keeps the founder schedule (no "trial ended" e-mail after the forfeit one).
  if (row?.forfeitedAt && !acc.founderWindowEndsAt) return [];
  const founder = !!row?.confirmedAt && !!row.wave;
  const plan: DueNotice[] = [{ kind: "trial_ends_soon", dueAt: new Date(end - SOON_MS) }];
  if (founder) {
    const deadline = acc.founderWindowEndsAt?.getTime();
    plan.push({ kind: "window_day1", dueAt: new Date(deadline ? deadline - WINDOW_MS : Math.max(end, row!.confirmedAt!.getTime())) });
    if (deadline) {
      plan.push(
        { kind: "window_day2", dueAt: new Date(deadline - 2 * DAY_MS) },
        { kind: "window_day3", dueAt: new Date(deadline - DAY_MS) },
        { kind: "window_forfeit", dueAt: new Date(deadline) },
      );
    }
  } else {
    plan.push({ kind: "trial_ended", dueAt: new Date(end) });
  }
  return plan.filter((n) => n.dueAt.getTime() <= now.getTime());
}

/** Too late to be useful: skipped instead of sent. The forfeit e-mail is never "late" (it tells the person what changed). */
export const tooLate = (n: DueNotice, now: Date) => n.kind !== "window_forfeit" && n.kind !== "window_day1" && now.getTime() - n.dueAt.getTime() > LATE_MS;
