import { todayIn } from "./calendar";

/**
 * Money periods for the SOJI App (APP-524): one definition for every screen that sums money or hours by month or year.
 * The period is the calendar month/year in the account's time zone; entries and hour logs are stored as dates (00:00 UTC of
 * the day), so the range is [first day 00:00 UTC, next first day 00:00 UTC).
 */
export const accountMonth = (timeZone: string, now = new Date()) => todayIn(timeZone, now).slice(0, 7);
export const accountYear = (timeZone: string, now = new Date()) => Number(todayIn(timeZone, now).slice(0, 4));

export function monthRange(month: string): { from: Date; to: Date } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return { from: new Date(Date.UTC(y, m - 1, 1)), to: new Date(Date.UTC(y, m, 1)) };
}

export function yearRange(year: number): { from: Date; to: Date } {
  return { from: new Date(Date.UTC(year, 0, 1)), to: new Date(Date.UTC(year + 1, 0, 1)) };
}
