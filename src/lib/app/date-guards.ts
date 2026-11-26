import { addDays, todayIn } from "./calendar";

/**
 * Date limits for logged facts (APP-513 QA F1/R1; product decision 26/11/2026). "Today" is always the account's time
 * zone. Dates are "YYYY-MM-DD" strings, compared as strings (same format, same order).
 *
 * - Paid earnings, expenses and hours already happened: today or earlier, not more than 10 years back.
 * - Pending earnings are an expected payment: up to 365 days ahead (and the same 10 years back).
 * - A one-off reminder is about the future: today or later.
 */
export const OLDEST_LOG_DAYS = 3650;
export const PENDING_AHEAD_DAYS = 365;

export type EntryDateError = "date_future_paid" | "date_too_far" | "date_too_old";

export function accountToday(timeZone: string | null | undefined, now = new Date()): string {
  return todayIn(timeZone || "Europe/Lisbon", now);
}

const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Finance entry date: null when allowed, otherwise the reason. */
export function entryDateError(ymd: string, today: string, e: { kind: "INCOME" | "EXPENSE"; status?: "PAID" | "PENDING" | null }): EntryDateError | null {
  if (!isYmd(ymd) || ymd < addDays(today, -OLDEST_LOG_DAYS)) return "date_too_old";
  const pending = e.kind === "INCOME" && e.status === "PENDING";
  if (pending) return ymd > addDays(today, PENDING_AHEAD_DAYS) ? "date_too_far" : null;
  return ymd > today ? "date_future_paid" : null;
}

/** Hours date: today or earlier, not more than 10 years back. */
export function loggedDateOk(ymd: string, today: string): boolean {
  return isYmd(ymd) && ymd <= today && ymd >= addDays(today, -OLDEST_LOG_DAYS);
}

/** One-off reminder date: today or later. */
export function reminderDateOk(ymd: string, today: string): boolean {
  return isYmd(ymd) && ymd >= today;
}

/**
 * Interview or test date of an application (APP-520 Lead review, v1 parity): it may be in the future, up to 365 days
 * ahead, or a past one being recorded, up to 365 days back.
 */
export const EVENT_RANGE_DAYS = 365;
export function eventDateError(ymd: string, today: string): "date_too_far" | "date_too_old" | null {
  if (!isYmd(ymd) || ymd < addDays(today, -EVENT_RANGE_DAYS)) return "date_too_old";
  return ymd > addDays(today, EVENT_RANGE_DAYS) ? "date_too_far" : null;
}
