import { z } from "zod";
import { FX_CURRENCIES } from "./fx";
import { loggedDateOk } from "./date-guards";

/**
 * "My work" (spec 2026-11-12 §5): jobs the person got. Pure helpers: the input schema, what an income is worth from hours or
 * tasks, and the "link to X?" suggestion for older incomes written by hand.
 */
export const PAY_TYPES = ["HOURLY", "TASK", "FIXED"] as const;
export type PayType = (typeof PAY_TYPES)[number];
export const WORK_STATUSES = ["ACTIVE", "PAUSED", "ENDED"] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const workSchema = z.object({
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().max(120).nullable().optional(),
  payType: z.enum(PAY_TYPES).default("HOURLY"),
  fixedPeriod: z.enum(["MONTH", "PROJECT"]).nullable().optional(),
  rate: z.number().min(0).max(1_000_000).nullable().optional(),
  currency: z.string().refine((c) => (FX_CURRENCIES as readonly string[]).includes(c)).default("USD"),
  startDate: ymd.nullable().optional(),
  endDate: ymd.nullable().optional(),
  status: z.enum(WORK_STATUSES).default("ACTIVE"),
  notes: z.string().max(1000).nullable().optional(),
});
export type WorkInput = z.input<typeof workSchema>;

/** Amount (in currency units) for an income: hours × rate, tasks × rate, or the fixed amount. Null when it cannot be worked out. */
export function incomeFrom(w: { payType: string; rateCents: number | null }, q: { hours?: number | null; tasks?: number | null }): number | null {
  if (w.rateCents == null) return null;
  const rate = w.rateCents / 100;
  if (w.payType === "HOURLY") return q.hours ? Math.round(rate * q.hours * 100) / 100 : null;
  if (w.payType === "TASK") return q.tasks ? Math.round(rate * q.tasks * 100) / 100 : null;
  return rate;
}

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * The work an older income most likely belongs to: its project or platform text equals a work's title or company
 * (accents, case and punctuation ignored). Only a suggestion; nothing is linked without the person's yes.
 */
export function suggestWork<W extends { id: string; title: string; company: string | null }>(entry: { project: string | null; platform: string | null }, works: W[]): W | null {
  const keys = [norm(entry.project), norm(entry.platform)].filter(Boolean);
  if (!keys.length) return null;
  const hits = works.filter((w) => keys.includes(norm(w.title)) || (w.company && keys.includes(norm(w.company))));
  return hits.length === 1 ? hits[0]! : null;
}

/**
 * APP-528 QA M7: a work's dates. Start and end (when written) are real days, today or earlier in the account's time zone and
 * at most 10 years back (the hours rule), and the end is not before the start. Returns true when the dates are fine.
 */
export function workDatesOk(i: { startDate?: string | null; endDate?: string | null; status?: string | null }, today: string): boolean {
  const start = i.startDate || null;
  const end = i.status === "ENDED" ? i.endDate || null : null;
  if (start && !loggedDateOk(start, today)) return false;
  if (end && !loggedDateOk(end, today)) return false;
  if (start && end && end < start) return false;
  return true;
}
