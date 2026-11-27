"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { PLATFORM_STAGES, platformKey } from "@/lib/app/platforms";
import { signUndo, verifyUndo } from "@/lib/app/undo-token";
import { accountMonth, monthRange } from "@/lib/app/periods";
import { NO_PLATFORM_KEY, panelWorks, type PlatformPanelData } from "@/lib/app/platforms-v2";

/**
 * Dinheiro › Plataformas v2 (APP-528): the platform panel data in one call, and delete/restore with "Desfazer" for hour
 * sessions, works and platform details. Same access as the v1 board (finance: view to read, edit to change); every row is
 * checked against the account. Deletes answer with a signed snapshot (undo-token.ts) so the restore brings the same row
 * back with the same id. No schema change.
 */
export type PlatV2Result =
  | { ok: true; undo?: string; id?: string }
  | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" };

async function guard(level: "view" | "edit") {
  try {
    return (await requireFeature("finance", level)).account;
  } catch (e) {
    if (e instanceof AppAccessError) return e.reason;
    throw e;
  }
}
const revalidate = () => revalidatePath("/[locale]/app", "layout");
const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const day = (s: string | null) => (s ? new Date(`${s}T00:00:00Z`) : null);

/** Everything the panel shows beyond the row: the saved details, the works for this platform and its recent hours. */
export async function platformPanelData(key: string): Promise<({ ok: true } & PlatformPanelData) | { ok: false; error: "signed_out" | "forbidden" | "not_found" }> {
  const a = await guard("view");
  if (typeof a === "string") return { ok: false, error: a };
  if (typeof key !== "string" || key.length > 120) return { ok: false, error: "not_found" };
  const k = key === NO_PLATFORM_KEY ? NO_PLATFORM_KEY : platformKey(key);
  if (!k) return { ok: false, error: "not_found" };
  const { from, to } = monthRange(accountMonth(a.timezone));
  const [platforms, works, names, acc] = await Promise.all([
    appDb().proPlatform.findMany({ where: { accountId: a.id } }),
    appDb().proWork.findMany({ where: { accountId: a.id }, orderBy: [{ startDate: "desc" }] }),
    // QA M4: the platform names written on this account's sessions, so the query below reads only this platform's hours
    // (a platform used rarely still shows its recent hours, whatever the other platforms logged).
    k === NO_PLATFORM_KEY ? Promise.resolve([] as { platform: string }[]) : appDb().proSession.findMany({ where: { accountId: a.id }, distinct: ["platform"], select: { platform: true } }),
    appDb().academyLearner.findUnique({ where: { id: a.id }, select: { financeCurrency: true } }),
  ]);
  const spellings = names.map((n) => n.platform).filter((n) => platformKey(n) === k);
  const sessions = spellings.length
    ? await appDb().proSession.findMany({ where: { accountId: a.id, platform: { in: spellings } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 30, select: { id: true, platform: true, date: true, minutes: true, note: true } })
    : [];
  const base = acc?.financeCurrency ?? "EUR";
  const mine = panelWorks(works, k);
  const entries = mine.length
    ? await appDb().finEntry.findMany({ where: { accountId: a.id, kind: "INCOME", workId: { in: mine.map((w) => w.id) } }, select: { workId: true, date: true, amountBaseCents: true, baseCurrency: true } })
    : [];
  // Bug 27/11: name the application a work came from (moved to "A trabalhar"), so the project is recognisable here.
  const appIds = mine.map((w) => w.applicationId).filter((x): x is string => !!x);
  const apps = appIds.length ? await appDb().proApplication.findMany({ where: { accountId: a.id, id: { in: appIds } }, select: { id: true, title: true } }) : [];
  const appTitle = new Map(apps.map((x) => [x.id, x.title]));
  const p = k === NO_PLATFORM_KEY ? null : (platforms.find((x) => platformKey(x.name) === k) ?? null);
  return {
    ok: true,
    base,
    platform: p ? { id: p.id, name: p.name, stage: p.stage, rateCents: p.rateCents, currency: p.currency, payCadence: p.payCadence, payDay: p.payDay, notes: p.notes } : null,
    works: mine.map((w) => {
      const linked = entries.filter((e) => e.workId === w.id);
      // QA M5: incomes without a value in the base currency are left out of the totals and counted, like the Resumo.
      const of = linked.filter((e) => e.baseCurrency === base && e.amountBaseCents != null);
      return {
        id: w.id,
        title: w.title,
        company: w.company,
        payType: w.payType,
        fixedPeriod: w.fixedPeriod,
        rateCents: w.rateCents,
        currency: w.currency,
        startDate: ymd(w.startDate),
        endDate: ymd(w.endDate),
        status: (["ACTIVE", "PAUSED", "ENDED"].includes(w.status) ? w.status : "ACTIVE") as "ACTIVE" | "PAUSED" | "ENDED",
        notes: w.notes,
        monthCents: of.filter((e) => e.date >= from && e.date < to).reduce((s, e) => s + (e.amountBaseCents ?? 0), 0),
        totalCents: of.reduce((s, e) => s + (e.amountBaseCents ?? 0), 0),
        missingFx: linked.length - of.length,
        fromApplication: w.applicationId ? (appTitle.get(w.applicationId) ?? null) : null,
      };
    }),
    sessions: sessions.map((s) => ({ id: s.id, date: s.date.toISOString().slice(0, 10), minutes: s.minutes, note: s.note })),
  };
}

/** Manual stage (or back to automatic with null). Creates the platform's saved details when they did not exist yet. */
export async function setPlatformStage(name: string, stage: string | null): Promise<PlatV2Result> {
  const a = await guard("edit");
  if (typeof a === "string") return { ok: false, error: a };
  const n = typeof name === "string" ? name.trim().slice(0, 80) : "";
  if (!n || (stage !== null && !(PLATFORM_STAGES as readonly string[]).includes(stage))) return { ok: false, error: "invalid" };
  const existing = (await appDb().proPlatform.findMany({ where: { accountId: a.id }, select: { id: true, name: true } })).find((p) => platformKey(p.name) === platformKey(n));
  if (existing) await appDb().proPlatform.update({ where: { id: existing.id }, data: { stage } });
  else {
    if ((await appDb().proPlatform.count({ where: { accountId: a.id } })) >= 200) return { ok: false, error: "invalid" };
    await appDb().proPlatform.create({ data: { accountId: a.id, name: n, stage } });
  }
  revalidate();
  return { ok: true };
}

type SessionSnap = { id: string; platform: string; workId: string | null; date: string; minutes: number; note: string | null; timeKind: string | null; importCurrency: string | null; createdAt: string };

export async function removeSession(id: string): Promise<PlatV2Result> {
  const a = await guard("edit");
  if (typeof a === "string") return { ok: false, error: a };
  const s = await appDb().proSession.findFirst({ where: { id, accountId: a.id } });
  if (!s) return { ok: false, error: "not_found" };
  await appDb().proSession.delete({ where: { id: s.id } });
  revalidate();
  const snap: SessionSnap = { id: s.id, platform: s.platform, workId: s.workId, date: s.date.toISOString().slice(0, 10), minutes: s.minutes, note: s.note, timeKind: s.timeKind, importCurrency: s.importCurrency, createdAt: s.createdAt.toISOString() };
  return { ok: true, undo: signUndo("session-delete", a.id, snap) };
}

/** Undo of removeSession: same id; refused when the id exists again (the token restores once while the row is back). */
export async function restoreSession(token: string): Promise<PlatV2Result> {
  const a = await guard("edit");
  if (typeof a === "string") return { ok: false, error: a };
  const s = verifyUndo<SessionSnap>(token, "session-delete", a.id);
  if (!s) return { ok: false, error: "invalid" };
  if (await appDb().proSession.findUnique({ where: { id: s.id }, select: { id: true } })) return { ok: false, error: "invalid" };
  const workId = s.workId ? ((await appDb().proWork.findFirst({ where: { id: s.workId, accountId: a.id }, select: { id: true } }))?.id ?? null) : null;
  await appDb().proSession.create({ data: { id: s.id, accountId: a.id, platform: s.platform, workId, date: day(s.date)!, minutes: s.minutes, note: s.note, timeKind: s.timeKind, importCurrency: s.importCurrency, createdAt: new Date(s.createdAt) } });
  revalidate();
  return { ok: true, id: s.id };
}

type WorkSnap = {
  id: string;
  applicationId: string | null;
  title: string;
  company: string | null;
  payType: string;
  fixedPeriod: string | null;
  rateCents: number | null;
  currency: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
  /** Incomes and hour sessions that were linked to the work (unlinked on delete, linked again on restore). */
  entryIds: string[];
  sessionIds: string[];
};

export async function removeWork(id: string): Promise<PlatV2Result> {
  const a = await guard("edit");
  if (typeof a === "string") return { ok: false, error: a };
  const w = await appDb().proWork.findFirst({ where: { id, accountId: a.id } });
  if (!w) return { ok: false, error: "not_found" };
  const [entries, sessions] = await Promise.all([
    appDb().finEntry.findMany({ where: { accountId: a.id, workId: w.id }, select: { id: true } }),
    appDb().proSession.findMany({ where: { accountId: a.id, workId: w.id }, select: { id: true } }),
  ]);
  await appDb().$transaction([
    appDb().finEntry.updateMany({ where: { accountId: a.id, workId: w.id }, data: { workId: null } }),
    appDb().proSession.updateMany({ where: { accountId: a.id, workId: w.id }, data: { workId: null } }),
    appDb().proWork.delete({ where: { id: w.id } }),
  ]);
  revalidate();
  const snap: WorkSnap = {
    id: w.id,
    applicationId: w.applicationId,
    title: w.title,
    company: w.company,
    payType: w.payType,
    fixedPeriod: w.fixedPeriod,
    rateCents: w.rateCents,
    currency: w.currency,
    startDate: ymd(w.startDate),
    endDate: ymd(w.endDate),
    status: w.status,
    notes: w.notes,
    createdAt: w.createdAt.toISOString(),
    entryIds: entries.map((e) => e.id),
    sessionIds: sessions.map((s) => s.id),
  };
  return { ok: true, undo: signUndo("work-delete", a.id, snap) };
}

export async function restoreWork(token: string): Promise<PlatV2Result> {
  const a = await guard("edit");
  if (typeof a === "string") return { ok: false, error: a };
  const w = verifyUndo<WorkSnap>(token, "work-delete", a.id);
  if (!w) return { ok: false, error: "invalid" };
  if (await appDb().proWork.findUnique({ where: { id: w.id }, select: { id: true } })) return { ok: false, error: "invalid" };
  const app = w.applicationId ? await appDb().proApplication.findFirst({ where: { id: w.applicationId, accountId: a.id }, select: { id: true } }) : null;
  await appDb().$transaction([
    appDb().proWork.create({
      data: {
        id: w.id,
        accountId: a.id,
        applicationId: app?.id ?? null,
        title: w.title,
        company: w.company,
        payType: w.payType,
        fixedPeriod: w.fixedPeriod,
        rateCents: w.rateCents,
        currency: w.currency,
        startDate: day(w.startDate),
        endDate: day(w.endDate),
        status: w.status,
        notes: w.notes,
        createdAt: new Date(w.createdAt),
      },
    }),
    // Only rows that are still unlinked go back (one linked to another work meanwhile keeps that link).
    appDb().finEntry.updateMany({ where: { accountId: a.id, id: { in: w.entryIds.slice(0, 5000) }, workId: null }, data: { workId: w.id } }),
    appDb().proSession.updateMany({ where: { accountId: a.id, id: { in: w.sessionIds.slice(0, 5000) }, workId: null }, data: { workId: w.id } }),
  ]);
  revalidate();
  return { ok: true, id: w.id };
}

type PlatformSnap = { id: string; name: string; stage: string | null; rateCents: number | null; currency: string; payCadence: string | null; payDay: string | null; notes: string | null; createdAt: string };

/** Removes the platform's saved details (rate, payday, notes, manual stage). Hours, works and money stay. */
export async function removePlatform(id: string): Promise<PlatV2Result> {
  const a = await guard("edit");
  if (typeof a === "string") return { ok: false, error: a };
  const p = await appDb().proPlatform.findFirst({ where: { id, accountId: a.id } });
  if (!p) return { ok: false, error: "not_found" };
  await appDb().proPlatform.delete({ where: { id: p.id } });
  revalidate();
  const snap: PlatformSnap = { id: p.id, name: p.name, stage: p.stage, rateCents: p.rateCents, currency: p.currency, payCadence: p.payCadence, payDay: p.payDay, notes: p.notes, createdAt: p.createdAt.toISOString() };
  return { ok: true, undo: signUndo("platform-delete", a.id, snap) };
}

export async function restorePlatform(token: string): Promise<PlatV2Result> {
  const a = await guard("edit");
  if (typeof a === "string") return { ok: false, error: a };
  const p = verifyUndo<PlatformSnap>(token, "platform-delete", a.id);
  if (!p) return { ok: false, error: "invalid" };
  // Same id, or the same platform saved again meanwhile under any spelling (QA M6: platform key, case-insensitive):
  // refuse rather than create a second row for the same platform.
  if (await appDb().proPlatform.findUnique({ where: { id: p.id }, select: { id: true } })) return { ok: false, error: "invalid" };
  const same = (await appDb().proPlatform.findMany({ where: { accountId: a.id }, select: { name: true } })).some((x) => platformKey(x.name) === platformKey(p.name));
  if (same) return { ok: false, error: "invalid" };
  await appDb().proPlatform.create({ data: { id: p.id, accountId: a.id, name: p.name, stage: p.stage, rateCents: p.rateCents, currency: p.currency, payCadence: p.payCadence, payDay: p.payDay, notes: p.notes, createdAt: new Date(p.createdAt) } });
  revalidate();
  return { ok: true, id: p.id };
}
