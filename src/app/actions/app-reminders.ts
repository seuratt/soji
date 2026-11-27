"use server";

import { appDb, appDbNull } from "@/lib/app/db";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { isDate } from "@/lib/app/reminders/engine";
import { REMINDER_LIMIT, reminderSchema, type ReminderInput } from "@/lib/app/reminders/schema";
import { PALETTE } from "@/lib/app/reminders/templates";
import { accountToday, reminderDateOk } from "@/lib/app/date-guards";

/**
 * Reminders and calendar actions (spec ESPECIFICACAO_LEMBRETES_CALENDARIO_2026-11-12). Paid Pro only (not the free week).
 * Every row is checked against the signed-in account.
 */
export type RemResult = { ok: true; id?: string; url?: string } | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" | "date_past" | "limit" };

async function guard() {
  try {
    return (await requireFeature("reminders", "edit")).account;
  } catch (e) {
    if (e instanceof AppAccessError) return e.reason;
    throw e;
  }
}
const ok = (id?: string): RemResult => {
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id };
};
const day = (s: string) => new Date(`${s}T00:00:00Z`);

export type { ReminderInput } from "@/lib/app/reminders/schema";

async function ownCategory(accountId: string, id: string | null | undefined) {
  if (!id) return null;
  return (await appDb().proReminderCategory.findFirst({ where: { id, accountId }, select: { id: true } }))?.id ?? null;
}

function toData(v: z.output<typeof reminderSchema>, categoryId: string | null) {
  return {
    title: v.title,
    notes: v.notes || null,
    categoryId,
    startDate: day(v.startDate),
    time: v.time || null,
    unit: v.unit,
    interval: v.unit === "NONE" ? 1 : v.interval,
    byMonths: v.unit === "MONTH" || v.unit === "YEAR" ? (v.byMonths?.length ? [...new Set(v.byMonths)].sort((a, b) => a - b) : undefined) : undefined,
    monthDay: v.unit === "MONTH" || v.unit === "YEAR" ? (v.monthDay ?? null) : null,
    endDate: v.unit === "NONE" || !v.endDate ? null : day(v.endDate),
    count: v.unit === "NONE" ? null : (v.count ?? null),
    leadDays: v.leadDays,
    email: v.email,
    templateKey: v.templateKey || null,
    sourceUrl: v.sourceUrl || null,
  };
}

/** One reminder, or several when a template needs more than one series (e.g. Spain's 20 Apr/Jul/Oct + 30 Jan). */
export async function createReminders(inputs: ReminderInput[]): Promise<RemResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  if (!inputs.length || inputs.length > 4) return { ok: false, error: "invalid" };
  const parsed = inputs.map((i) => reminderSchema.safeParse(i));
  if (parsed.some((p) => !p.success)) return { ok: false, error: "invalid" };
  // APP-513 QA F1: a one-off reminder is for today or later (a repeating series may start in the past and keep going).
  const today = accountToday(a.timezone);
  // APP-532 A QA I1: a distinct code per refusal, so the form can say what to change.
  if (parsed.some((p) => p.data!.unit === "NONE" && !reminderDateOk(p.data!.startDate, today))) return { ok: false, error: "date_past" };
  if ((await appDb().proReminder.count({ where: { accountId: a.id, archivedAt: null } })) + inputs.length > REMINDER_LIMIT) return { ok: false, error: "limit" };
  let first: string | undefined;
  for (const p of parsed) {
    const v = p.data!;
    const r = await appDb().proReminder.create({ data: { accountId: a.id, ...toData(v, await ownCategory(a.id, v.categoryId)) } });
    first ??= r.id;
  }
  return ok(first);
}

/**
 * "Desfazer" after deleting a reminder (APP-532 A): re-creates the deleted series as it was. Unlike `createReminders` it
 * does not refuse a one-off date in the past (the person is putting back what they had), but keeps the limit.
 */
export async function restoreReminder(input: ReminderInput): Promise<RemResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const p = reminderSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  if ((await appDb().proReminder.count({ where: { accountId: a.id, archivedAt: null } })) + 1 > REMINDER_LIMIT) return { ok: false, error: "limit" };
  const r = await appDb().proReminder.create({ data: { accountId: a.id, ...toData(p.data, await ownCategory(a.id, p.data.categoryId)) } });
  return ok(r.id);
}

/** Edits the whole series (scope "series") or only one occurrence (scope "occurrence": date, time and title of that day). */
export async function updateReminder(id: string, input: ReminderInput, scope: { kind: "series" } | { kind: "occurrence"; occKey: string }): Promise<RemResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const r = await appDb().proReminder.findFirst({ where: { id, accountId: a.id } });
  if (!r) return { ok: false, error: "not_found" };
  const p = reminderSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  if (scope.kind === "occurrence") {
    if (!isDate(scope.occKey)) return { ok: false, error: "invalid" };
    const date = day(scope.occKey);
    const data = { moveTo: p.data.startDate !== scope.occKey ? day(p.data.startDate) : null, timeOverride: p.data.time || null, titleOverride: p.data.title !== r.title ? p.data.title : null, leadSentAt: null, dueSentAt: null };
    await appDb().proReminderOccurrence.upsert({ where: { reminderId_date: { reminderId: r.id, date } }, update: data, create: { reminderId: r.id, accountId: a.id, date, ...data } });
    return ok(r.id);
  }
  const d = toData(p.data, await ownCategory(a.id, p.data.categoryId));
  await appDb().proReminder.update({ where: { id: r.id }, data: { ...d, byMonths: d.byMonths ?? appDbNull() } });
  return ok(r.id);
}

/** Deletes the series (and its occurrence states). */
export async function deleteReminder(id: string): Promise<RemResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const r = await appDb().proReminder.findFirst({ where: { id, accountId: a.id }, select: { id: true } });
  if (!r) return { ok: false, error: "not_found" };
  await appDb().$transaction([appDb().proReminderOccurrence.deleteMany({ where: { reminderId: r.id } }), appDb().proReminder.delete({ where: { id: r.id } })]);
  return ok();
}

/** Done / undo / skip / snooze one occurrence (keyed by its original date). */
export async function occurrenceAction(id: string, occKey: string, action: "done" | "undo" | "skip" | "snooze1" | "snooze3" | "snooze7"): Promise<RemResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  if (!isDate(occKey)) return { ok: false, error: "invalid" };
  const r = await appDb().proReminder.findFirst({ where: { id, accountId: a.id }, select: { id: true } });
  if (!r) return { ok: false, error: "not_found" };
  const now = new Date();
  const data =
    action === "done"
      ? { status: "DONE", doneAt: now, snoozeUntil: null }
      : action === "skip"
        ? { status: "SKIPPED", doneAt: null, snoozeUntil: null }
        : action === "undo"
          ? { status: null, doneAt: null }
          : { snoozeUntil: new Date(now.getTime() + Number(action.slice(6)) * 86_400_000), dueSentAt: null, status: null };
  const date = day(occKey);
  await appDb().proReminderOccurrence.upsert({ where: { reminderId_date: { reminderId: r.id, date } }, update: data, create: { reminderId: r.id, accountId: a.id, date, ...data } });
  return ok(r.id);
}

const catSchema = z.object({ name: z.string().trim().min(1).max(60), color: z.enum(PALETTE) });

export async function saveCategory(input: { id?: string | null; name: string; color: string }): Promise<RemResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const p = catSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  if (input.id) {
    const c = await appDb().proReminderCategory.findFirst({ where: { id: input.id, accountId: a.id }, select: { id: true } });
    if (!c) return { ok: false, error: "not_found" };
    await appDb().proReminderCategory.update({ where: { id: c.id }, data: p.data });
    return ok(c.id);
  }
  if ((await appDb().proReminderCategory.count({ where: { accountId: a.id } })) >= 30) return { ok: false, error: "invalid" };
  const sort = await appDb().proReminderCategory.count({ where: { accountId: a.id } });
  const c = await appDb().proReminderCategory.create({ data: { accountId: a.id, ...p.data, sort } });
  return ok(c.id);
}

/** Deletes a category; its reminders stay, without a category. */
export async function deleteCategory(id: string): Promise<RemResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const c = await appDb().proReminderCategory.findFirst({ where: { id, accountId: a.id }, select: { id: true } });
  if (!c) return { ok: false, error: "not_found" };
  await appDb().$transaction([appDb().proReminder.updateMany({ where: { accountId: a.id, categoryId: c.id }, data: { categoryId: null } }), appDb().proReminderCategory.delete({ where: { id: c.id } })]);
  return ok();
}

/** Creates (or replaces) the private .ics subscription link. The old link stops working at once. */
export async function rotateCalendarLink(): Promise<RemResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const token = randomBytes(24).toString("hex");
  await appDb().academyLearner.update({ where: { id: a.id }, data: { calendarToken: token } });
  const { absoluteUrl } = await import("@/lib/site");
  return { ok: true, url: absoluteUrl(`/api/calendar/${token}.ics`) };
}

/** Calendar items for a date range (view access: paid Pro, or a downgraded account read-only). At most ~13 months at once. */
export async function calendarRange(from: string, to: string): Promise<{ ok: true; items: import("@/lib/app/reminders/service").CalItem[] } | { ok: false }> {
  if (!isDate(from) || !isDate(to) || to < from || Date.parse(to) - Date.parse(from) > 400 * 86_400_000) return { ok: false };
  let account;
  try {
    account = (await requireFeature("reminders", "view")).account;
  } catch {
    return { ok: false };
  }
  const [{ calendarItems }, { CALENDAR_COPY }, { appLocale, appPath }] = await Promise.all([import("@/lib/app/reminders/service"), import("@/lib/app/copy-calendar"), import("@/lib/app/copy")]);
  const l = appLocale(account.locale);
  const k = CALENDAR_COPY[l].one;
  const items = await calendarItems(account.id, account.timezone || "Europe/Lisbon", from, to, { interview: k.interview, test: k.test, followup: k.followup, payment: k.payment, workEnd: k.workEnd, match: k.match }, appPath(l));
  return { ok: true, items };
}
