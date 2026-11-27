import { z } from "zod";
import { isDate, isTime } from "./engine";

/** Most reminders an account keeps (archived ones do not count). */
export const REMINDER_LIMIT = 300;

/** Validation of a reminder series from the form (spec ESPECIFICACAO_LEMBRETES_CALENDARIO_2026-11-12). */
export const reminderSchema = z
  .object({
    title: z.string().trim().min(1).max(140),
    notes: z.string().trim().max(1000).optional().nullable(),
    categoryId: z.string().max(191).optional().nullable(),
    startDate: z.string().refine(isDate),
    time: z.string().refine(isTime).optional().nullable(),
    unit: z.enum(["NONE", "DAY", "WEEK", "MONTH", "YEAR"]),
    interval: z.number().int().min(1).max(365),
    byMonths: z.array(z.number().int().min(1).max(12)).max(12).optional().nullable(),
    monthDay: z.number().int().min(-1).max(31).refine((n) => n !== 0).optional().nullable(),
    endDate: z.string().refine(isDate).optional().nullable(),
    count: z.number().int().min(1).max(1000).optional().nullable(),
    leadDays: z.union([z.literal(0), z.literal(1), z.literal(3), z.literal(7)]),
    email: z.boolean(),
    templateKey: z.string().max(60).optional().nullable(),
    sourceUrl: z.string().url().max(300).refine((u) => u.startsWith("https://")).optional().nullable(),
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, { path: ["endDate"] });
export type ReminderInput = z.input<typeof reminderSchema>;
