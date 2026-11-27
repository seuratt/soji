"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { PAY_CADENCES, PLATFORM_STAGES, dedupeSessions, parseHours, sessionDupKey } from "@/lib/app/platforms";
import { isDate } from "@/lib/app/reminders/engine";
import type { ImportedApplication, ImportedSession } from "@/lib/app/csv-import";
import { mapStatus } from "@/lib/app/csv-import";
import { CLOSED_APPLICATION_STATUSES, FREE_ACTIVE_APPLICATIONS } from "@/lib/app/entitlements";
import { accountTransaction } from "@/lib/app/account-transaction";
import { accountToday, loggedDateOk } from "@/lib/app/date-guards";

/**
 * Platforms panel, hour sessions and CSV imports (spec docs/ESPECIFICACAO_PRO_V2_2026-11-13.md §5–7). Paid plans edit (finance
 * access for platforms and hours, applications access for the applications import); every row is checked against the account.
 */
/** `limited` (APP-520): rows left out of an applications import because the free plan's 15 active were reached (also counted in `skipped`). */
export type PlatResult = { ok: true; id?: string; added?: number; skipped?: number; limited?: number; duplicates?: number } | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" };

async function guard(feature: "finance" | "applications") {
  try {
    return (await requireFeature(feature, "edit")).account;
  } catch (e) {
    if (e instanceof AppAccessError) return e.reason;
    throw e;
  }
}
const ok = (x: Omit<Extract<PlatResult, { ok: true }>, "ok"> = {}): PlatResult => {
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, ...x };
};

const platformSchema = z.object({
  id: z.string().max(191).optional().nullable(),
  name: z.string().trim().min(1).max(80),
  stage: z.enum(PLATFORM_STAGES).nullable(),
  rate: z.number().min(0).max(100_000).nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  payCadence: z.enum(PAY_CADENCES).nullable(),
  payDay: z.string().trim().max(40).nullable(),
  notes: z.string().trim().max(1000).nullable(),
});
export type PlatformInput = z.input<typeof platformSchema>;

export async function savePlatform(input: PlatformInput): Promise<PlatResult> {
  const a = await guard("finance");
  if (typeof a === "string") return { ok: false, error: a };
  const p = platformSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  const v = p.data;
  const data = { name: v.name, stage: v.stage, rateCents: v.rate == null ? null : Math.round(v.rate * 100), currency: v.currency, payCadence: v.payCadence, payDay: v.payDay || null, notes: v.notes || null };
  if (v.id) {
    const row = await appDb().proPlatform.findFirst({ where: { id: v.id, accountId: a.id }, select: { id: true } });
    if (!row) return { ok: false, error: "not_found" };
    await appDb().proPlatform.update({ where: { id: row.id }, data });
    return ok({ id: row.id });
  }
  if ((await appDb().proPlatform.count({ where: { accountId: a.id } })) >= 200) return { ok: false, error: "invalid" };
  const row = await appDb().proPlatform.upsert({ where: { accountId_name: { accountId: a.id, name: v.name } }, update: data, create: { accountId: a.id, ...data } });
  return ok({ id: row.id });
}

export async function deletePlatform(id: string): Promise<PlatResult> {
  const a = await guard("finance");
  if (typeof a === "string") return { ok: false, error: a };
  const r = await appDb().proPlatform.deleteMany({ where: { id, accountId: a.id } });
  return r.count ? ok() : { ok: false, error: "not_found" };
}

const sessionSchema = z.object({ platform: z.string().trim().min(1).max(80), date: z.string().refine(isDate), hours: z.string().max(20), note: z.string().trim().max(300).optional().nullable(), workId: z.string().max(191).optional().nullable() });

export async function logSession(input: z.input<typeof sessionSchema>): Promise<PlatResult> {
  const a = await guard("finance");
  if (typeof a === "string") return { ok: false, error: a };
  const p = sessionSchema.safeParse(input);
  const minutes = p.success ? parseHours(p.data.hours) : null;
  if (!p.success || !minutes) return { ok: false, error: "invalid" };
  // APP-513 QA F1: hours are logged for today or earlier.
  if (!loggedDateOk(p.data.date, accountToday(a.timezone))) return { ok: false, error: "invalid" };
  const workId = p.data.workId ? ((await appDb().proWork.findFirst({ where: { id: p.data.workId, accountId: a.id }, select: { id: true } }))?.id ?? null) : null;
  const s = await appDb().proSession.create({ data: { accountId: a.id, platform: p.data.platform, workId, date: new Date(`${p.data.date}T00:00:00Z`), minutes, note: p.data.note || null } });
  return ok({ id: s.id });
}

export async function deleteSession(id: string): Promise<PlatResult> {
  const a = await guard("finance");
  if (typeof a === "string") return { ok: false, error: a };
  const r = await appDb().proSession.deleteMany({ where: { id, accountId: a.id } });
  return r.count ? ok() : { ok: false, error: "not_found" };
}

/** Hour sessions from CSV (already read and previewed in the browser; checked again here). */
export async function importSessions(rows: ImportedSession[]): Promise<PlatResult> {
  const a = await guard("finance");
  if (typeof a === "string") return { ok: false, error: a };
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 2000) return { ok: false, error: "invalid" };
  // APP-528: imported hours follow the same date rule as hours logged by hand (today or earlier, at most 10 years back).
  const today = accountToday(a.timezone);
  const clean = rows.filter((r) => isDate(r.date) && loggedDateOk(r.date, today) && typeof r.platform === "string" && r.platform.trim() && Number.isInteger(r.minutes) && r.minutes > 0 && r.minutes <= 1440);
  if (!clean.length) return { ok: false, error: "invalid" };
  // APP-528 QA I3: repeats inside the file and sessions already saved are skipped (v1 and v2), so a sheet imported twice
  // does not double the hours. `duplicates` is part of `skipped`.
  const fresh = dedupeSessions(clean, await existingSessionKeys(a.id, clean));
  const duplicates = fresh.inFile + fresh.existing;
  if (fresh.rows.length) await appDb().proSession.createMany({ data: fresh.rows.map((r) => ({ accountId: a.id, platform: r.platform.trim().slice(0, 80), date: new Date(`${r.date}T00:00:00Z`), minutes: r.minutes, note: r.note ? String(r.note).slice(0, 300) : null })) });
  return ok({ added: fresh.rows.length, skipped: rows.length - fresh.rows.length, duplicates });
}

/** Keys (sessionDupKey) of the account's saved sessions on the days of `rows`. */
async function existingSessionKeys(accountId: string, rows: { date: string }[]): Promise<string[]> {
  const days = [...new Set(rows.map((r) => r.date))].sort();
  if (!days.length) return [];
  const saved = await appDb().proSession.findMany({ where: { accountId, date: { gte: new Date(`${days[0]}T00:00:00Z`), lte: new Date(`${days[days.length - 1]}T00:00:00Z`) } }, select: { platform: true, date: true, minutes: true } });
  return saved.map((s) => sessionDupKey({ platform: s.platform, date: s.date.toISOString().slice(0, 10), minutes: s.minutes }));
}

/** Import preview (APP-528 QA I3): how many readable rows already exist as saved sessions. Read-only. */
export async function countExistingSessions(rows: ImportedSession[]): Promise<{ ok: true; existing: number } | { ok: false }> {
  let accountId: string;
  try {
    accountId = (await requireFeature("finance", "view")).account.id;
  } catch (e) {
    if (e instanceof AppAccessError) return { ok: false };
    throw e;
  }
  if (!Array.isArray(rows) || rows.length > 2000) return { ok: false };
  const clean = rows.filter((r) => r && isDate(r.date) && typeof r.platform === "string" && r.platform.trim() && Number.isInteger(r.minutes) && r.minutes > 0);
  return { ok: true, existing: dedupeSessions(clean, await existingSessionKeys(accountId, clean)).existing };
}

/**
 * Applications from CSV (Huntr, Teal, Simplify, own sheet). Duplicates (same title and company, any case) are skipped. Imported
 * rows never trigger the 7-day "no reply" e-mail (old applications would all fire at once).
 */
export async function importApplications(rows: ImportedApplication[]): Promise<PlatResult> {
  let a: Awaited<ReturnType<typeof requireFeature>>["account"];
  let paid: boolean;
  try {
    const r = await requireFeature("applications", "edit");
    a = r.account;
    paid = r.ent.paid;
  } catch (e) {
    if (e instanceof AppAccessError) return { ok: false, error: e.reason };
    throw e;
  }
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 500) return { ok: false, error: "invalid" };
  // Free plan (APP-520, rule of entitlements.ts): an import never takes the account past 15 active applications. Closed
  // outcomes (rejected, no reply, withdrawn) do not count and always come in; the active ones beyond the room are left out.
  // Count and insert run in one transaction that locks the account row (APP-520 QA M6), so two imports at once cannot
  // both see the same room. Paid plans have no limit and skip the lock.
  const accountId = a.id;
  const work = async (db: Pick<Prisma.TransactionClient, "proApplication">) => {
    let room = paid ? Infinity : Math.max(0, FREE_ACTIVE_APPLICATIONS - (await db.proApplication.count({ where: { accountId, status: { notIn: CLOSED_APPLICATION_STATUSES } } })));
    let limited = 0;
    const have = new Set((await db.proApplication.findMany({ where: { accountId }, select: { title: true, company: true } })).map((x) => `${x.title.toLowerCase()}|${(x.company ?? "").toLowerCase()}`));
    const now = new Date();
    const data: Prisma.ProApplicationCreateManyInput[] = [];
    let skipped = 0;
    for (const r of rows) {
      const title = typeof r.title === "string" ? r.title.trim().slice(0, 200) : "";
      const company = typeof r.company === "string" ? r.company.trim().slice(0, 120) || null : null;
      const key = `${title.toLowerCase()}|${(company ?? "").toLowerCase()}`;
      if (!title || have.has(key)) {
        skipped++;
        continue;
      }
      const status = mapStatus(String(r.status ?? ""));
      if (!CLOSED_APPLICATION_STATUSES.includes(status)) {
        if (room <= 0) {
          skipped++;
          limited++;
          continue;
        }
        room--;
      }
      have.add(key);
      const appliedAt = typeof r.appliedAt === "string" && isDate(r.appliedAt) ? new Date(`${r.appliedAt}T12:00:00Z`) : null;
      data.push({
        accountId,
        title,
        company,
        status,
        appliedAt: status === "SAVED" ? null : (appliedAt ?? now),
        lastChangeAt: now,
        remindAt: null,
        remindSentAt: now,
        externalUrl: typeof r.url === "string" && /^https?:\/\/\S+$/i.test(r.url) ? r.url.slice(0, 500) : null,
        notes: typeof r.notes === "string" ? r.notes.slice(0, 2000) || null : null,
        source: "MANUAL",
      });
    }
    if (data.length) await db.proApplication.createMany({ data });
    return { added: data.length, skipped, limited };
  };
  const r = paid ? await work(appDb()) : await accountTransaction(accountId, (tx) => work(tx));
  return ok({ added: r.added, skipped: r.skipped, ...(r.limited ? { limited: r.limited } : {}) });
}
