import { zonedToUtc } from "./reminders/engine";

/**
 * Interview / test date of an application in the account's time zone (APP-520): the form edits a local date and time;
 * the database keeps the instant (UTC).
 */
export function eventToUtc(date: string, time: string, timeZone: string | null | undefined): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = zonedToUtc(date, time, timeZone || "Europe/Lisbon");
  return Number.isNaN(d.getTime()) ? null : d;
}

/** The local date ("YYYY-MM-DD") and time ("HH:MM") of an instant in the account's time zone. */
export function eventParts(iso: string, timeZone: string | null | undefined): { date: string; time: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "Europe/Lisbon", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
