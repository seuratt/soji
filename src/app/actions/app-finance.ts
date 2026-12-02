"use server";

import { gameMilestone } from "@/lib/app/gamification/service";

import { accountTransaction } from "@/lib/app/account-transaction";
import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { getEcbHistory, FX_CURRENCIES, type FxDay } from "@/lib/app/fx";
import { rateOn } from "@/lib/app/fx-rate";
import { seal } from "@/lib/app/secret-box";
import { createRateLimiter } from "@/lib/rate-limit";
import { accountToday, entryDateError, type EntryDateError } from "@/lib/app/date-guards";
import { signUndo, verifyUndo } from "@/lib/app/undo-token";
import { isRealDay } from "@/lib/app/finance-csv";
import { open } from "@/lib/app/secret-box";

/**
 * Finance actions (APP-221/222/224). `finance:edit` = paid plans; every row is checked against the account.
 * The exchange rate is frozen when an entry is saved: ECB reference rate of that day (or the last published before it),
 * falling back to the live feed of the public calculator. If no rate exists, the entry is kept but left out of the totals.
 */
export type FinResult = { ok: true; id?: string; count?: number; skipped?: number; undo?: string } | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" | "rate_limited" | EntryDateError };
/** APP-527 removeEntry: also "closed" (the entry is inside a closed monthly check). */
export type RemoveResult = FinResult | { ok: false; error: "closed" };

const CURRENCIES = FX_CURRENCIES as readonly string[];
const entrySchema = z.object({
  kind: z.enum(["INCOME", "EXPENSE"]),
  // APP-527 QA I3: a real calendar day ("2026-02-31" used to roll over to 3 March).
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isRealDay),
  platform: z.string().trim().max(80).nullable().optional(),
  project: z.string().trim().max(120).nullable().optional(),
  category: z.enum(["fees", "equipment", "internet", "software", "other"]).nullable().optional(),
  amount: z.number().positive().max(10_000_000),
  currency: z.string().refine((c) => CURRENCIES.includes(c)),
  hours: z.number().min(0).max(1000).nullable().optional(),
  status: z.enum(["PAID", "PENDING"]).default("PAID"),
  note: z.string().max(500).nullable().optional(),
  /** Work the income came from (spec 2026-11-12 §5). Must belong to the account. */
  workId: z.string().max(40).nullable().optional(),
});
export type EntryInput = z.input<typeof entrySchema>;

const importLimit = createRateLimiter({ limit: 10, windowMs: 3_600_000, globalLimit: 500 });

async function guard() {
  try {
    return (await requireFeature("finance", "edit")).account;
  } catch (e) {
    if (e instanceof AppAccessError) return e.reason;
    throw e;
  }
}
/** APP-554: "Primeiro pagamento" milestone (only with the game on; never fails the save). */
const paidMilestone = (a: { id: string; email: string; timezone: string }) => gameMilestone(a, ["first-payment"]).catch(() => undefined);
const done = (r: Omit<Extract<FinResult, { ok: true }>, "ok"> = {}): FinResult => {
  revalidatePath("/[locale]/app/finance", "page");
  return { ok: true, ...r };
};

async function toRow(accountId: string, base: string, i: z.infer<typeof entrySchema>, ecb?: FxDay[]) {
  const cents = Math.round(i.amount * 100);
  const fx = await rateOn(i.currency, base, i.date, ecb);
  return {
    accountId,
    kind: i.kind,
    date: new Date(`${i.date}T00:00:00Z`),
    platform: i.platform || null,
    project: i.project || null,
    category: i.kind === "EXPENSE" ? (i.category ?? "other") : null,
    amountCents: cents,
    currency: i.currency,
    fxRate: fx,
    baseCurrency: base,
    amountBaseCents: fx == null ? null : Math.round(cents * fx),
    hours: i.kind === "INCOME" ? (i.hours ?? null) : null,
    status: i.kind === "INCOME" ? i.status : "PAID",
    noteEnc: seal(i.note),
    workId: i.kind === "INCOME" ? (i.workId ?? null) : null,
  };
}

/** A work id from the form is kept only when the work belongs to the account. */
async function ownWork(accountId: string, workId: string | null | undefined) {
  if (!workId) return null;
  return (await appDb().proWork.findFirst({ where: { id: workId, accountId }, select: { id: true } }))?.id ?? null;
}

export async function addEntry(input: EntryInput): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const p = entrySchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  // APP-513: paid earnings and expenses are today or earlier; a pending earning may be up to 365 days ahead (account zone).
  const dateError = entryDateError(p.data.date, accountToday(a.timezone), p.data);
  if (dateError) return { ok: false, error: dateError };
  p.data.workId = await ownWork(a.id, p.data.workId);
  const row = await appDb().finEntry.create({ data: await toRow(a.id, a.financeCurrency, p.data) });
  if (p.data.kind === "INCOME" && p.data.status === "PAID") await paidMilestone(a);
  return done({ id: row.id });
}

export async function updateEntry(id: string, input: EntryInput): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const p = entrySchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  const old = await appDb().finEntry.findFirst({ where: { id, accountId: a.id } });
  if (!old) return { ok: false, error: "not_found" };
  // Same date rules as addEntry (APP-513).
  const dateError = entryDateError(p.data.date, accountToday(a.timezone), p.data);
  if (dateError) return { ok: false, error: dateError };
  p.data.workId = p.data.workId === undefined ? old.workId : await ownWork(a.id, p.data.workId);
  const data = await toRow(a.id, old.baseCurrency, p.data);
  // Keep the stored note when the edit form did not send one.
  if (p.data.note === undefined) delete (data as { noteEnc?: unknown }).noteEnc;
  const changed=await accountTransaction(a.id,async tx=>{
    const entry=await tx.finEntry.findFirst({where:{id,accountId:a.id}});
    if(!entry) return false;
    if(entry.earningPeriod && entry.platform && await tx.finStatement.findFirst({where:{accountId:a.id,period:entry.earningPeriod,platform:entry.platform,currency:entry.currency,closedAt:{not:null}}})) return false;
    const sameGroup=entry.platform===data.platform && entry.currency===data.currency && data.status==="PAID" && data.kind==="INCOME";
    await tx.finEntry.update({where:{id},data:{...data,earningPeriod:sameGroup?entry.earningPeriod:null}});return true;
  });
  if (changed && p.data.kind === "INCOME" && p.data.status === "PAID") await paidMilestone(a);
  return changed?done({id}):{ok:false,error:"invalid"};
}

/**
 * Quick status flip from the list: a pending payment arrived.
 * APP-527 (decision from APP-513): a paid income cannot be in the future, so when the pending entry is dated after today
 * (account zone) it is moved to today and its exchange rate re-frozen for that day. Answers with an undo token
 * (`fin-paid`) that puts the previous status, date and rate back.
 */
export async function markPaid(id: string): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const old = await appDb().finEntry.findFirst({ where: { id, accountId: a.id, kind: "INCOME" } });
  if (!old) return { ok: false, error: "not_found" };
  const today = accountToday(a.timezone);
  const day = old.date.toISOString().slice(0, 10);
  const data: { status: string; date?: Date; fxRate?: number | null; amountBaseCents?: number | null } = { status: "PAID" };
  if (day > today) {
    const fx = await rateOn(old.currency, old.baseCurrency, today);
    data.date = new Date(`${today}T00:00:00Z`);
    data.fxRate = fx;
    data.amountBaseCents = fx == null ? null : Math.round(old.amountCents * fx);
  }
  await appDb().finEntry.update({ where: { id }, data });
  await paidMilestone(a);
  const undo = signUndo<PaidUndo>("fin-paid", a.id, {
    id,
    status: old.status,
    date: day,
    fxRate: old.fxRate == null ? null : Number(old.fxRate),
    amountBaseCents: old.amountBaseCents,
    setDate: data.date ? today : day,
  });
  return done({ id, undo });
}

type PaidUndo = { id: string; status: string; date: string; fxRate: number | null; amountBaseCents: number | null; setDate: string };

/** Undo of markPaid (APP-527): only while the entry is still as markPaid left it (paid, same date). */
export async function undoMarkPaid(token: string): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const u = verifyUndo<PaidUndo>(token, "fin-paid", a.id);
  if (!u) return { ok: false, error: "invalid" };
  const r = await appDb().finEntry.updateMany({
    where: { id: u.id, accountId: a.id, status: "PAID", date: new Date(`${u.setDate}T00:00:00Z`) },
    data: { status: u.status, date: new Date(`${u.date}T00:00:00Z`), fxRate: u.fxRate, amountBaseCents: u.amountBaseCents },
  });
  return r.count ? done({ id: u.id }) : { ok: false, error: "invalid" };
}

export async function deleteEntry(id: string): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const result=await accountTransaction(a.id,async tx=>{
    const entry=await tx.finEntry.findFirst({where:{id,accountId:a.id}});
    if(!entry) return "not_found" as const;
    if(entry.earningPeriod && entry.platform && await tx.finStatement.findFirst({where:{accountId:a.id,period:entry.earningPeriod,platform:entry.platform,currency:entry.currency,closedAt:{not:null}}})) return "invalid" as const;
    await tx.finEntry.delete({where:{id}});return null;
  });
  return result?{ok:false,error:result}:done();
}

type EntrySnapshot = {
  id: string;
  kind: string;
  date: string;
  platform: string | null;
  project: string | null;
  category: string | null;
  amountCents: number;
  currency: string;
  fxRate: number | null;
  baseCurrency: string;
  amountBaseCents: number | null;
  hours: number | null;
  status: string;
  noteEnc: string | null;
  workId: string | null;
  earningPeriod: string | null;
  importOrigin: string | null;
  createdAt: string;
};

/**
 * Delete with "Desfazer" (APP-527): same rules as deleteEntry (an entry inside a closed monthly check cannot go), and the
 * answer carries a signed snapshot of the row (`fin-delete`, see undo-token.ts) so restoreEntry can put it back with the
 * same id, fields and note (still sealed). No schema change and nothing kept on the server.
 */
export async function removeEntry(id: string): Promise<RemoveResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const result = await accountTransaction(a.id, async (tx) => {
    const entry = await tx.finEntry.findFirst({ where: { id, accountId: a.id } });
    if (!entry) return { error: "not_found" as const };
    if (entry.earningPeriod && entry.platform && (await tx.finStatement.findFirst({ where: { accountId: a.id, period: entry.earningPeriod, platform: entry.platform, currency: entry.currency, closedAt: { not: null } } }))) return { error: "closed" as const };
    await tx.finEntry.delete({ where: { id } });
    return { entry };
  });
  if (!("entry" in result) || !result.entry) return { ok: false, error: "error" in result && result.error === "closed" ? "closed" : "not_found" };
  const e = result.entry;
  const snap: EntrySnapshot = {
    id: e.id,
    kind: e.kind,
    date: e.date.toISOString().slice(0, 10),
    platform: e.platform,
    project: e.project,
    category: e.category,
    amountCents: e.amountCents,
    currency: e.currency,
    fxRate: e.fxRate == null ? null : Number(e.fxRate),
    baseCurrency: e.baseCurrency,
    amountBaseCents: e.amountBaseCents,
    hours: e.hours == null ? null : Number(e.hours),
    status: e.status,
    noteEnc: e.noteEnc,
    workId: e.workId,
    earningPeriod: e.earningPeriod,
    importOrigin: e.importOrigin,
    createdAt: e.createdAt.toISOString(),
  };
  return done({ id, undo: signUndo<EntrySnapshot>("fin-delete", a.id, snap) });
}

/**
 * Undo of removeEntry: recreates the row with the same id. Refused when:
 * - the id exists again (so a token restores once while the row is back; QA M3). A stored "used" marker was considered
 *   but the App database has no table for it and a schema change is out of scope: the only reuse left is after the same
 *   row is deleted again by another path within the 15 minutes, which brings back the person's own row;
 * - the row belongs to a monthly check that was closed meanwhile ("closed").
 */
export async function restoreEntry(token: string): Promise<RemoveResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const r = verifyUndo<EntrySnapshot>(token, "fin-delete", a.id);
  if (!r) return { ok: false, error: "invalid" };
  if (await appDb().finEntry.findUnique({ where: { id: r.id }, select: { id: true } })) return { ok: false, error: "invalid" };
  if (r.earningPeriod && r.platform && (await appDb().finStatement.findFirst({ where: { accountId: a.id, period: r.earningPeriod, platform: r.platform, currency: r.currency, closedAt: { not: null } } }))) {
    return { ok: false, error: "closed" };
  }
  const workId = await ownWork(a.id, r.workId);
  await appDb().finEntry.create({
    data: {
      id: r.id,
      accountId: a.id,
      kind: r.kind,
      date: new Date(`${r.date}T00:00:00Z`),
      platform: r.platform,
      project: r.project,
      category: r.category,
      amountCents: r.amountCents,
      currency: r.currency,
      fxRate: r.fxRate,
      baseCurrency: r.baseCurrency,
      amountBaseCents: r.amountBaseCents,
      hours: r.hours,
      status: r.status,
      noteEnc: r.noteEnc,
      workId,
      earningPeriod: r.earningPeriod,
      importOrigin: r.importOrigin,
      createdAt: new Date(r.createdAt),
    },
  });
  return done({ id: r.id });
}

/** The stored note of one entry, decrypted on the server for the edit dialog (APP-527 QA M1). */
export async function entryNote(id: string): Promise<{ ok: true; note: string } | { ok: false; error: "signed_out" | "forbidden" | "not_found" }> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const e = await appDb().finEntry.findFirst({ where: { id, accountId: a.id }, select: { noteEnc: true } });
  if (!e) return { ok: false, error: "not_found" };
  return { ok: true, note: open(e.noteEnc) ?? "" };
}

export async function setGoal(month: string, amount: number): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !(amount >= 0 && amount <= 10_000_000)) return { ok: false, error: "invalid" };
  if (amount === 0) await appDb().finGoal.deleteMany({ where: { accountId: a.id, month } });
  else
    await appDb().finGoal.upsert({
      where: { accountId_month: { accountId: a.id, month } },
      update: { targetCents: Math.round(amount * 100), currency: a.financeCurrency },
      create: { accountId: a.id, month, targetCents: Math.round(amount * 100), currency: a.financeCurrency },
    });
  return done();
}

/** Changing the base currency re-converts every entry with the rate of its own day (history stays honest). */
export async function setFinanceCurrency(cur: string): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  if (!CURRENCIES.includes(cur)) return { ok: false, error: "invalid" };
  await appDb().academyLearner.update({ where: { id: a.id }, data: { financeCurrency: cur } });
  const ecb = await getEcbHistory();
  const rows = await appDb().finEntry.findMany({ where: { accountId: a.id } });
  for (const r of rows) {
    const fx = await rateOn(r.currency, cur, r.date.toISOString().slice(0, 10), ecb);
    await appDb().finEntry.update({ where: { id: r.id }, data: { baseCurrency: cur, fxRate: fx, amountBaseCents: fx == null ? null : Math.round(r.amountCents * fx) } });
  }
  return done();
}

/** CSV import (APP-222): rows already mapped in the browser; at most 2 000, duplicates (same date, amount, currency, platform) skipped. */
export async function importEntries(rows: EntryInput[]): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  if (!importLimit.check(a.id).ok) return { ok: false, error: "rate_limited" };
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 2000) return { ok: false, error: "invalid" };
  // APP-527 QA I1–I3: every row is checked again here (real day, positive amount, the App date rules), not only in the
  // browser; rows that fail are counted in `skipped`.
  const today = accountToday(a.timezone);
  const parsed = rows
    .map((r) => entrySchema.safeParse(r))
    .filter((p) => p.success && !entryDateError(p.data.date, today, p.data))
    .map((p) => p.data!);
  const skipped = rows.length - parsed.length;
  if (!parsed.length) return { ok: false, error: "invalid" };
  const ecb=await getEcbHistory();
  const prepared=await Promise.all(parsed.map(r=>toRow(a.id,a.financeCurrency,r,ecb)));
  const key=(r:{date:Date;amountCents:number;currency:string;platform:string|null;kind:string;status:string})=>JSON.stringify([r.date.toISOString(),r.amountCents,r.currency,r.platform?.toLowerCase()??"",r.kind,r.status]);
  const count=await accountTransaction(a.id,async tx=>{
    const existing=await tx.finEntry.findMany({where:{accountId:a.id},select:{date:true,amountCents:true,currency:true,platform:true,kind:true,status:true}});
    const seen=new Set(existing.map(key));
    const data=prepared.filter(r=>{const k=key(r);if(seen.has(k))return false;seen.add(k);return true;}).map(r=>({...r,importOrigin:"csv"}));
    if(data.length) await tx.finEntry.createMany({data});
    return data.length;
  });
  return done({count, skipped});
}

/** "Link to X?" on an older income written by hand (spec 2026-11-12 §5): only after the person confirms. */
export async function linkEntryToWork(entryId: string, workId: string | null): Promise<FinResult> {
  const a = await guard();
  if (typeof a === "string") return { ok: false, error: a };
  const entry = await appDb().finEntry.findFirst({ where: { id: entryId, accountId: a.id, kind: "INCOME" }, select: { id: true } });
  if (!entry) return { ok: false, error: "not_found" };
  const w = await ownWork(a.id, workId);
  if (workId && !w) return { ok: false, error: "not_found" };
  await appDb().finEntry.update({ where: { id: entryId }, data: { workId: w } });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id: entryId };
}
