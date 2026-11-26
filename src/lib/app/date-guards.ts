import { addDays, todayIn } from "./calendar";

/**
 * Date limits for logged facts (APP-513 QA F1). Earnings and hours are facts that already happened: never after today
 * in the account's time zone, and not absurdly old. A one-off reminder is about the future: never before today.
 * Dates are "YYYY-MM-DD" strings, compared as strings (same format, same order).
 */
export const OLDEST_LOG_DAYS = 3650;

export function accountToday(timeZone: string | null | undefined, now = new Date()): string {
  return todayIn(timeZone || "Europe/Lisbon", now);
}

/** Earning or hours date: from `today - 10 years` to `today`. */
export function loggedDateOk(ymd: string, today: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) && ymd <= today && ymd >= addDays(today, -OLDEST_LOG_DAYS);
}

/** One-off reminder date: today or later. */
export function reminderDateOk(ymd: string, today: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) && ymd >= today;
}
