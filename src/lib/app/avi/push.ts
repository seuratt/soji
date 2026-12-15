/**
 * Avi fase 5 · when a reminder push may go out (docs/AVI_FASE5_VOZ.md). Pure. Pedro's poll 15/12: at most 1 push a day,
 * at the reminder hour the person chose, never between 22:00 and 08:00 in their time zone, only while today's task is not
 * done, and it stops by itself after 3 days with no activity (same spirit as the bell's REMINDER_STOP_AFTER).
 * The "1 a day" itself is enforced by the sender with a unique ledger row per day (push_sent:<day>).
 */
export const PUSH_QUIET_FROM = 22;
export const PUSH_QUIET_TO = 8;
export const PUSH_STOP_AFTER_DAYS = 3;
/** Pre-ask: after "Agora não", ask again only after this many days. */
export const PUSH_ASK_SNOOZE_DAYS = 14;

const dayNum = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000);

export function pushDecision(i: { today: string; hour: number; reminderHour: number | null; lastActiveDay: string | null; paused: boolean; hidden: boolean }): boolean {
  if (i.reminderHour == null || i.paused || i.hidden) return false;
  if (i.hour < PUSH_QUIET_TO || i.hour >= PUSH_QUIET_FROM) return false;
  if (i.hour < i.reminderHour) return false;
  if (!i.lastActiveDay || i.lastActiveDay === i.today) return false;
  // Active yesterday or the day before: remind. 3+ days with nothing: stay quiet (the e-mails take over).
  return dayNum(i.today) - dayNum(i.lastActiveDay) < PUSH_STOP_AFTER_DAYS;
}

/** The pre-ask may show: push supported, permission not decided yet, not snoozed. */
export function mayAsk(i: { supported: boolean; permission: "default" | "granted" | "denied"; snoozedUntil: number | null; now: number }): boolean {
  return i.supported && i.permission === "default" && (i.snoozedUntil == null || i.now >= i.snoozedUntil);
}

/** Line of the day, rotating (the same text never two days in a row while there are 2+ lines). */
export const lineOfDay = (today: string, count: number) => (count <= 0 ? 0 : dayNum(today) % count);
