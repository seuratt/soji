"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { workDatesOk, workSchema, type WorkInput } from "@/lib/app/work";
import { accountToday } from "@/lib/app/date-guards";

/**
 * "My work" actions (spec 2026-11-12 §5). Same access as the applications board: paid plans edit, a downgraded account reads.
 * Every row is checked against the account.
 */
export type WorkResult = { ok: true; id?: string } | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" };

async function guard() {
  try {
    return (await requireFeature("finance", "edit")).account;
  } catch (e) {
    if (e instanceof AppAccessError) return e.reason;
    throw e;
  }
}
const done = (id?: string): WorkResult => {
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id };
};
const day = (s: string | null | undefined) => (s ? new Date(`${s}T00:00:00Z`) : null);
/** APP-528 QA M7: "today" is the account's day (an ended work on the evening of the 30th in Lisbon ends on the 30th). */
const todayOf = (timeZone: string | null | undefined) => day(accountToday(timeZone))!;

function toData(i: ReturnType<typeof workSchema.parse>, today: Date) {
  return {
    title: i.title,
    company: i.company || null,
    payType: i.payType,
    fixedPeriod: i.payType === "FIXED" ? (i.fixedPeriod ?? "MONTH") : null,
    rateCents: i.rate == null ? null : Math.round(i.rate * 100),
    currency: i.currency,
    startDate: day(i.startDate),
    endDate: i.status === "ENDED" ? (day(i.endDate) ?? today) : day(i.endDate),
    status: i.status,
    notes: i.notes || null,
  };
}

export async function createWork(input: WorkInput & { applicationId?: string | null }): Promise<WorkResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const p = workSchema.safeParse(input);
  if (!p.success || !workDatesOk(p.data, accountToday(a.timezone))) return { ok: false, error: "invalid" };
  const app = input.applicationId ? await appDb().proApplication.findFirst({ where: { id: input.applicationId, accountId: a.id }, select: { id: true } }) : null;
  const row = await appDb().proWork.create({ data: { accountId: a.id, applicationId: app?.id ?? null, ...toData(p.data, todayOf(a.timezone)), startDate: day(p.data.startDate) ?? todayOf(a.timezone) } });
  return done(row.id);
}

export async function updateWork(id: string, input: WorkInput): Promise<WorkResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const p = workSchema.safeParse(input);
  if (!p.success || !workDatesOk(p.data, accountToday(a.timezone))) return { ok: false, error: "invalid" };
  const old = await appDb().proWork.findFirst({ where: { id, accountId: a.id } });
  if (!old) return { ok: false, error: "not_found" };
  await appDb().proWork.update({ where: { id }, data: toData(p.data, todayOf(a.timezone)) });
  return done(id);
}

/** Pause, resume or end. Ending keeps the history and the linked incomes; the application keeps its status. */
export async function setWorkStatus(id: string, status: "ACTIVE" | "PAUSED" | "ENDED"): Promise<WorkResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  if (!["ACTIVE", "PAUSED", "ENDED"].includes(status)) return { ok: false, error: "invalid" };
  const old = await appDb().proWork.findFirst({ where: { id, accountId: a.id } });
  if (!old) return { ok: false, error: "not_found" };
  await appDb().proWork.update({ where: { id }, data: { status, endDate: status === "ENDED" ? (old.endDate ?? todayOf(a.timezone)) : null } });
  return done(id);
}

export async function deleteWork(id: string): Promise<WorkResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const r = await appDb().proWork.deleteMany({ where: { id, accountId: a.id } });
  if (!r.count) return { ok: false, error: "not_found" };
  // Incomes stay; they only lose the link.
  await appDb().finEntry.updateMany({ where: { accountId: a.id, workId: id }, data: { workId: null } });
  return done();
}
