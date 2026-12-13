"use server";

import { appliedWeek } from "@/lib/app/applied-week";
import { appDb, appJobReader } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { PAY_CADENCES } from "@/lib/app/platforms";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { applicationRoom, CLOSED_APPLICATION_STATUSES } from "@/lib/app/entitlements";
import { cleanExternalUrl, isStatus, snoozeUntil, statusPatch } from "@/lib/app/applications";
import type { ApplicationStatus } from "@/lib/app/profile-schema";
import { prisma } from "@/lib/prisma";
import { parseTechRowSlug, techRowSlug } from "@/lib/app/tech-feed";
import { getWorldRole, parseWorldRowSlug, worldRowSlug } from "@/lib/app/world-feed";
import { signUndo, verifyUndo } from "@/lib/app/undo-token";
import { accountToday, eventDateError } from "@/lib/app/date-guards";
import { eventParts } from "@/lib/app/application-event";
import { gameOnMove, gameRestoreRows, gameRevokeApp, gameRevokeBySrc, type GameRows } from "@/lib/app/gamification/service";

/** APP-554 · game hook after a board move; never fails the action. */
async function gameMove(g: GameCtx, app: Parameters<typeof gameOnMove>[1], from: string | null, to: string, eventId: string) {
  await gameOnMove(g, app, from, to, eventId).catch((e) => console.error("[game] move hook", e instanceof Error ? e.message : e));
}

/**
 * Applications board actions (APP-070). Every action: signed in + `applications:edit` (paid plans) + the row belongs to the account.
 * Results are plain objects so client components can show a toast; nothing throws to the browser.
 */
export type ActionResult = { ok: true; id?: string } | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" | "free_limit" | "week_limit" | "date_too_far" | "date_too_old" };
/**
 * createApplication's result (APP-517 QA I2): `created` says whether THIS call made the row, so an "Undo" only ever
 * deletes what it created; `status` is the row's status after the call (the real one when it already existed).
 */
export type CreateResult = { ok: true; id?: string; created: boolean; status: ApplicationStatus } | Extract<ActionResult, { ok: false }>;

const activeApplications = (accountId: string) =>
  appDb().proApplication.count({ where: { accountId, status: { notIn: CLOSED_APPLICATION_STATUSES } } });

type GameCtx = { account: { id: string; email: string; timezone: string | null; plan: string; stripeSubId: string | null }; granted: boolean };
async function guard(): Promise<{ accountId: string; paid: boolean; timezone: string | null; game: GameCtx } | ActionResult> {
  try {
    const { account, ent } = await requireFeature("applications", "edit");
    const a = account as { id: string; email: string; timezone?: string | null; plan: string; stripeSubId?: string | null };
    return {
      accountId: account.id,
      paid: ent.paid,
      timezone: a.timezone ?? null,
      // APP-554: what the game hooks need (they run only while the gamification switch is on).
      game: { account: { id: a.id, email: a.email, timezone: a.timezone ?? null, plan: a.plan, stripeSubId: a.stripeSubId ?? null }, granted: ent.granted },
    };
  } catch (e) {
    if (e instanceof AppAccessError) return { ok: false, error: e.reason };
    throw e;
  }
}
const isErr = (g: { accountId: string } | ActionResult): g is ActionResult => "ok" in g;

async function own(accountId: string, id: string) {
  return appDb().proApplication.findFirst({ where: { id, accountId } });
}

const done = (id?: string): ActionResult => {
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id };
};

/** Free plan: room for one more "Candidatei-me" this week (10 a week, Pedro 2026-12-13). Pro: always. */
async function appliedRoom(paid: boolean, accountId: string): Promise<boolean> {
  return paid || (await appliedWeek(accountId)).left > 0;
}

/** From a job on the site (jobSlug) or an external link with a title. Status SAVED or APPLIED. */
export async function createApplication(input: {
  jobSlug?: string;
  externalUrl?: string;
  title?: string;
  company?: string;
  status?: ApplicationStatus;
  source?: "SITE" | "MM_WEEKLY" | "MANUAL";
  /** CV version sent with it (Market Match fills it with the tailored version, spec CV IA §10.1). Must belong to the account. */
  cvVersionId?: string | null;
}): Promise<CreateResult> {
  const g = await guard();
  if (isErr(g)) return g as Extract<ActionResult, { ok: false }>;
  // Free plan: up to 15 active applications (Pedro 2026-11-25). Updating one already on the board is always fine.
  if (!g.paid && input.jobSlug) {
    const known = await appDb().proApplication.findFirst({ where: { accountId: g.accountId, jobSlug: input.jobSlug }, select: { id: true } });
    if (!known && !applicationRoom({ paid: false }, await activeApplications(g.accountId))) return { ok: false, error: "free_limit" };
  } else if (!g.paid && !applicationRoom({ paid: false }, await activeApplications(g.accountId))) return { ok: false, error: "free_limit" };
  if (input.status === "APPLIED" && !(await appliedRoom(g.paid, g.accountId))) {
    // An application already marked applied never counts twice (already() keeps it as it is).
    const known = input.jobSlug ? await appDb().proApplication.findFirst({ where: { accountId: g.accountId, jobSlug: input.jobSlug, appliedAt: { not: null } }, select: { id: true } }) : null;
    if (!known) return { ok: false, error: "week_limit" };
  }
  const cvVersionId =
    input.cvVersionId && (await appDb().cvVersion.findFirst({ where: { id: input.cvVersionId, accountId: g.accountId }, select: { id: true } })) ? input.cvVersionId : null;
  const status: ApplicationStatus = input.status === "APPLIED" ? "APPLIED" : "SAVED";
  const now = new Date();
  let title = (input.title ?? "").trim().slice(0, 200);
  let company = (input.company ?? "").trim().slice(0, 120) || null;
  let jobSlug: string | null = null;
  let externalUrl: string | null = null;

  const techSlug = input.jobSlug ? parseTechRowSlug(input.jobSlug) : null;
  const worldSlug = input.jobSlug ? parseWorldRowSlug(input.jobSlug) : null;
  if (worldSlug) {
    // APP-549 · Worldwide role: tracked as "world:<slug>", linked to the employer's posting.
    const w = await getWorldRole(worldSlug);
    if (!w || w.techSlug) return { ok: false, error: "not_found" };
    const rowSlug = worldRowSlug(w.slug);
    const existing = await appDb().proApplication.findFirst({ where: { accountId: g.accountId, jobSlug: rowSlug } });
    if (existing) return already(existing, status);
    jobSlug = rowSlug;
    externalUrl = cleanExternalUrl(w.applyUrl || w.url);
    title = w.title.slice(0, 200);
    company = w.company.slice(0, 120);
  } else if (techSlug) {
    // Tech & Startups role (audit 2026-11-25, step 3): tracked as "tech:<slug>", linked to the employer's posting.
    const t = await prisma.techJob.findUnique({ where: { slug: techSlug }, select: { slug: true, title: true, company: true, url: true } });
    if (!t) return { ok: false, error: "not_found" };
    const rowSlug = techRowSlug(t.slug);
    const existing = await appDb().proApplication.findFirst({ where: { accountId: g.accountId, jobSlug: rowSlug } });
    if (existing) return already(existing, status);
    jobSlug = rowSlug;
    externalUrl = cleanExternalUrl(t.url);
    title = t.title.slice(0, 200);
    company = t.company.slice(0, 120);
  } else if (input.jobSlug) {
    const job = await appJobReader().findUnique({ where: { slug: input.jobSlug }, select: { slug: true, company: true, translations: { where: { locale: "en" }, select: { title: true } } } });
    if (!job) return { ok: false, error: "not_found" };
    // One row per job per account: pressing "I applied" twice updates the same row.
    const existing = await appDb().proApplication.findFirst({ where: { accountId: g.accountId, jobSlug: job.slug } });
    if (existing) {
      if (cvVersionId && !existing.cvVersionId) await appDb().proApplication.update({ where: { id: existing.id }, data: { cvVersionId } });
      return already(existing, status);
    }
    jobSlug = job.slug;
    title = job.translations[0]?.title ?? title;
    company = job.company;
  } else {
    externalUrl = cleanExternalUrl(input.externalUrl);
    if (!externalUrl && input.externalUrl) return { ok: false, error: "invalid" };
  }
  if (!title) return { ok: false, error: "invalid" };

  const patch = status === "APPLIED" ? statusPatch({ status: "SAVED", appliedAt: null }, "APPLIED", now)! : null;
  const row = await appDb().proApplication.create({
    data: {
      accountId: g.accountId,
      jobSlug,
      externalUrl,
      title,
      company,
      status,
      appliedAt: patch?.appliedAt ?? null,
      remindAt: patch?.remindAt ?? null,
      source: input.source ?? (jobSlug ? "SITE" : "MANUAL"),
      cvVersionId,
    },
  });
  const created = await appDb().proApplicationEvent.create({ data: { applicationId: row.id, from: null, to: status } });
  // Idempotency without a schema change (APP-517 QA I4): two simultaneous requests for the same job can both pass the
  // findFirst above. After creating, the oldest row for this job wins; a younger duplicate (this one) is removed and the
  // call answers like "it already existed".
  if (jobSlug) {
    const rows = await appDb().proApplication.findMany({ where: { accountId: g.accountId, jobSlug }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, status: true } });
    const keep = rows[0];
    if (keep && keep.id !== row.id) {
      await appDb().$transaction([appDb().proApplicationEvent.deleteMany({ where: { applicationId: row.id } }), appDb().proApplication.deleteMany({ where: { id: row.id } })]);
      return already(keep as { id: string; status: string }, status);
    }
  }
  await gameMove(g.game, row, null, status, created.id);
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id: row.id, created: true, status };
}

/** The job was already on the board: APPLIED moves it forward, SAVED leaves it as it is. Never `created`. */
async function already(row: { id: string; status: string }, want: ApplicationStatus): Promise<CreateResult> {
  if (want === "APPLIED" && row.status !== "APPLIED") {
    const r = await changeStatus(row.id, "APPLIED");
    if (!r.ok) return r;
    return { ok: true, id: row.id, created: false, status: "APPLIED" };
  }
  return { ok: true, id: row.id, created: false, status: (isStatus(row.status) ? row.status : "SAVED") as ApplicationStatus };
}

export async function changeStatus(id: string, to: string): Promise<ActionResult> {
  const g = await guard();
  if (isErr(g)) return g;
  if (!isStatus(to)) return { ok: false, error: "invalid" };
  const row = await own(g.accountId, id);
  if (!row) return { ok: false, error: "not_found" };
  if (to === "APPLIED" && !row.appliedAt && !(await appliedRoom(g.paid, g.accountId))) return { ok: false, error: "week_limit" };
  const patch = statusPatch(row, to, new Date());
  if (!patch) return { ok: true, id };
  const [, ev] = await appDb().$transaction([
    appDb().proApplication.update({ where: { id }, data: patch }),
    appDb().proApplicationEvent.create({ data: { applicationId: id, from: row.status, to } }),
  ]);
  await gameMove(g.game, row, row.status, to, (ev as { id: string }).id);
  // Hired (spec 2026-11-12 §5): the first move to WORKING opens a "work" for it, so incomes can be linked.
  if (to === "WORKING" && !(await appDb().proWork.findFirst({ where: { accountId: g.accountId, applicationId: id }, select: { id: true } }))) {
    await appDb().proWork.create({
      data: { accountId: g.accountId, applicationId: id, title: row.title, company: row.company, startDate: new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z") },
    });
  }
  return done(id);
}

export async function updateApplication(
  id: string,
  input: { notes?: string; title?: string; company?: string; cvVersionId?: string | null; eventAt?: string | null; eventKind?: "INTERVIEW" | "TEST" | null },
): Promise<ActionResult> {
  const g = await guard();
  if (isErr(g)) return g;
  const row = await own(g.accountId, id);
  if (!row) return { ok: false, error: "not_found" };
  const data: Record<string, unknown> = {};
  if (input.notes !== undefined) data.notes = input.notes.slice(0, 5000) || null;
  if (input.title !== undefined) {
    const t = input.title.trim().slice(0, 200);
    if (!t) return { ok: false, error: "invalid" };
    data.title = t;
  }
  if (input.company !== undefined) data.company = input.company.trim().slice(0, 120) || null;
  if (input.cvVersionId !== undefined) {
    if (input.cvVersionId && !(await appDb().cvVersion.findFirst({ where: { id: input.cvVersionId, accountId: g.accountId }, select: { id: true } }))) {
      return { ok: false, error: "not_found" };
    }
    data.cvVersionId = input.cvVersionId;
  }
  if (input.eventAt !== undefined) {
    const d = input.eventAt ? new Date(input.eventAt) : null;
    if (d && Number.isNaN(d.getTime())) return { ok: false, error: "invalid" };
    // Interview or test date (APP-520): up to 365 days ahead or back, "today" in the account's time zone.
    if (d) {
      const tz = g.timezone || "Europe/Lisbon";
      const dateErr = eventDateError(eventParts(d.toISOString(), tz).date, accountToday(tz));
      if (dateErr) return { ok: false, error: dateErr };
    }
    data.eventAt = d;
    data.eventKind = d ? (input.eventKind === "TEST" ? "TEST" : "INTERVIEW") : null;
  }
  await appDb().proApplication.update({ where: { id }, data });
  return done(id);
}

/** Reminder button "remind me again in 7 days". */
export async function snoozeReminder(id: string): Promise<ActionResult> {
  const g = await guard();
  if (isErr(g)) return g;
  const row = await own(g.accountId, id);
  if (!row || row.status !== "APPLIED") return { ok: false, error: "not_found" };
  await appDb().proApplication.update({ where: { id }, data: { remindAt: snoozeUntil(new Date()), remindSentAt: null } });
  return done(id);
}

export async function deleteApplication(id: string): Promise<ActionResult> {
  const g = await guard();
  if (isErr(g)) return g;
  const row = await own(g.accountId, id);
  if (!row) return { ok: false, error: "not_found" };
  const evIds = (await appDb().proApplicationEvent.findMany({ where: { applicationId: id }, select: { id: true } })).map((e) => e.id);
  await appDb().$transaction([appDb().proApplicationEvent.deleteMany({ where: { applicationId: id } }), appDb().proApplication.delete({ where: { id } })]);
  // APP-554 R2-I2: deleting reverses what the application gave (milestones already shown stay).
  await gameRevokeApp(g.accountId, id, evIds).catch(() => []);
  return done();
}

const hiredSchema = z.object({
  rate: z.number().min(0).max(100_000).nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  payType: z.enum(["HOURLY", "TASK"]),
  payCadence: z.enum(PAY_CADENCES).nullable(),
  payDay: z.string().trim().max(40).nullable(),
});
export type HiredInput = z.input<typeof hiredSchema>;

/**
 * The "hired" moment (council 2026-11-18): right after a move to WORKING, the rate and payday go into the work that was opened
 * for the application and, when it names a company, into that platform's row (finance access only). Empty fields change nothing.
 */
export async function setupHired(id: string, input: HiredInput): Promise<ActionResult> {
  const g = await guard();
  if (isErr(g)) return g;
  const row = await own(g.accountId, id);
  if (!row) return { ok: false, error: "not_found" };
  // Only while the application is still "Working" (APP-519 QA M3: the move may have been undone meanwhile).
  if (row.status !== "WORKING") return { ok: false, error: "invalid" };
  const p = hiredSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  const v = p.data;
  const rateCents = v.rate == null ? null : Math.round(v.rate * 100);
  await appDb().proWork.updateMany({
    where: { accountId: g.accountId, applicationId: id },
    data: { payType: v.payType, currency: v.currency, ...(rateCents != null ? { rateCents } : {}) },
  });
  const name = row.company?.trim().slice(0, 80);
  if (name) {
    const canFinance = await requireFeature("finance", "edit").then(() => true, () => false);
    if (canFinance) {
      const data = { currency: v.currency, ...(rateCents != null ? { rateCents } : {}), ...(v.payCadence ? { payCadence: v.payCadence } : {}), ...(v.payDay ? { payDay: v.payDay } : {}) };
      await appDb().proPlatform.upsert({ where: { accountId_name: { accountId: g.accountId, name } }, update: data, create: { accountId: g.accountId, name, ...data } });
    }
  }
  return done(id);
}

// ---------------------------------------------------------------------------------------------------------------
// App v2 (APP-519): move and delete answer with a signed undo token, so "Desfazer" puts back exactly what was there.
// The v1 board keeps using changeStatus / deleteApplication above.
// ---------------------------------------------------------------------------------------------------------------

/** `undo`: signed token for undoMove/restoreApplication. `hired`: the move opened a work (ask for rate and payday). */
export type UndoableResult = { ok: true; id?: string; undo?: string; hired?: boolean } | Extract<ActionResult, { ok: false }>;

type MovePrev = { status: string; appliedAt: string | null; lastChangeAt: string; remindAt: string | null; remindSentAt: string | null };
type MoveUndo = { id: string; to: ApplicationStatus; prev: MovePrev; eventId: string; workId: string | null };

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const date = (s: string | null | undefined) => {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};
const isClosed = (s: string) => CLOSED_APPLICATION_STATUSES.includes(s);

/**
 * Move an application (APP-519). Like changeStatus, plus:
 * - the free plan cannot bring a closed application back to an active stage beyond its 15 active (`free_limit`);
 * - the answer carries a signed undo token with the previous fields, the history event it wrote and the work it
 *   opened (first move to WORKING), so undoMove restores the row exactly and removes both.
 */
export async function moveApplication(id: string, to: string): Promise<UndoableResult> {
  const g = await guard();
  if (isErr(g)) return g as Extract<ActionResult, { ok: false }>;
  if (!isStatus(to)) return { ok: false, error: "invalid" };
  const row = await own(g.accountId, id);
  if (!row) return { ok: false, error: "not_found" };
  if (!g.paid && isClosed(row.status) && !isClosed(to) && !applicationRoom({ paid: false }, await activeApplications(g.accountId))) {
    return { ok: false, error: "free_limit" };
  }
  if (to === "APPLIED" && !row.appliedAt && !(await appliedRoom(g.paid, g.accountId))) return { ok: false, error: "week_limit" };
  const patch = statusPatch(row, to, new Date());
  if (!patch) return { ok: true, id };
  const [, event] = await appDb().$transaction([
    appDb().proApplication.update({ where: { id }, data: patch }),
    appDb().proApplicationEvent.create({ data: { applicationId: id, from: row.status, to } }),
  ]);
  let workId: string | null = null;
  if (to === "WORKING" && !(await appDb().proWork.findFirst({ where: { accountId: g.accountId, applicationId: id }, select: { id: true } }))) {
    const work = await appDb().proWork.create({
      data: { accountId: g.accountId, applicationId: id, title: row.title, company: row.company, startDate: new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z") },
    });
    workId = work.id;
  }
  await gameMove(g.game, row, row.status, to, (event as { id: string }).id);
  const prev: MovePrev = { status: row.status, appliedAt: iso(row.appliedAt), lastChangeAt: row.lastChangeAt.toISOString(), remindAt: iso(row.remindAt), remindSentAt: iso(row.remindSentAt) };
  const undo = signUndo<MoveUndo>("app-move", g.accountId, { id, to, prev, eventId: (event as { id: string }).id, workId });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id, undo, hired: to === "WORKING" && row.status !== "WORKING" };
}

/** Puts back what moveApplication changed: the previous fields, without its history event or the work it opened. */
export async function undoMove(token: string): Promise<ActionResult> {
  const g = await guard();
  if (isErr(g)) return g;
  const u = verifyUndo<MoveUndo>(token, "app-move", g.accountId);
  if (!u || !isStatus(u.prev.status)) return { ok: false, error: "invalid" };
  const row = await own(g.accountId, u.id);
  if (!row) return { ok: false, error: "not_found" };
  // Changed again since (another tab, a later move): do not overwrite the newer state.
  if (row.status !== u.to) return { ok: false, error: "invalid" };
  // Single use (APP-519 QA M4): the token is bound to the history event its move wrote, which the undo deletes. A
  // replayed token (the row came back to the same stage later) finds no event and is refused.
  if (!(await appDb().proApplicationEvent.findFirst({ where: { id: u.eventId, applicationId: u.id }, select: { id: true } }))) return { ok: false, error: "invalid" };
  await appDb().$transaction([
    appDb().proApplication.update({
      where: { id: u.id },
      data: { status: u.prev.status, appliedAt: date(u.prev.appliedAt), lastChangeAt: date(u.prev.lastChangeAt) ?? new Date(), remindAt: date(u.prev.remindAt), remindSentAt: date(u.prev.remindSentAt) },
    }),
    appDb().proApplicationEvent.deleteMany({ where: { id: u.eventId, applicationId: u.id } }),
  ]);
  // APP-554: the XP that move gave goes with it.
  await gameRevokeBySrc(g.accountId, u.eventId).catch(() => undefined);
  // The work opened by that move goes too, unless money or hours were already logged against it.
  if (u.workId) {
    const [entries, sessions] = await Promise.all([
      appDb().finEntry.count({ where: { accountId: g.accountId, workId: u.workId } }),
      appDb().proSession.count({ where: { accountId: g.accountId, workId: u.workId } }),
    ]);
    if (!entries && !sessions) await appDb().proWork.deleteMany({ where: { id: u.workId, accountId: g.accountId, applicationId: u.id } });
  }
  return done(u.id);
}

type RowSnapshot = {
  id: string;
  jobSlug: string | null;
  externalUrl: string | null;
  title: string;
  company: string | null;
  status: string;
  appliedAt: string | null;
  lastChangeAt: string;
  remindAt: string | null;
  remindSentAt: string | null;
  eventAt: string | null;
  eventKind: string | null;
  cvVersionId: string | null;
  notes: string | null;
  source: string;
  createdAt: string;
  preparedAt: string | null;
  preparedMessage: string | null;
  preparedRate: unknown;
};
type DeleteUndo = { row: RowSnapshot; events: { id: string; from: string | null; to: string; at: string }[]; game?: GameRows };

/** Delete an application and its history (APP-519); the answer's undo token holds both for restoreApplication. */
export async function removeApplication(id: string): Promise<UndoableResult> {
  const g = await guard();
  if (isErr(g)) return g as Extract<ActionResult, { ok: false }>;
  const row = await own(g.accountId, id);
  if (!row) return { ok: false, error: "not_found" };
  const events = await appDb().proApplicationEvent.findMany({ where: { applicationId: id }, orderBy: { at: "asc" } });
  await appDb().$transaction([appDb().proApplicationEvent.deleteMany({ where: { applicationId: id } }), appDb().proApplication.delete({ where: { id } })]);
  // APP-554 R2-I2: what the application gave goes with it; the undo token keeps it for "Desfazer".
  const game = await gameRevokeApp(g.accountId, id, events.map((e) => e.id)).catch(() => [] as GameRows);
  const snap: RowSnapshot = {
    id: row.id,
    jobSlug: row.jobSlug,
    externalUrl: row.externalUrl,
    title: row.title,
    company: row.company,
    status: row.status,
    appliedAt: iso(row.appliedAt),
    lastChangeAt: row.lastChangeAt.toISOString(),
    remindAt: iso(row.remindAt),
    remindSentAt: iso(row.remindSentAt),
    eventAt: iso(row.eventAt),
    eventKind: row.eventKind,
    cvVersionId: row.cvVersionId,
    notes: row.notes,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
    preparedAt: iso(row.preparedAt),
    preparedMessage: row.preparedMessage,
    preparedRate: row.preparedRate ?? null,
  };
  const undo = signUndo<DeleteUndo>("app-delete", g.accountId, { row: snap, events: events.map((e) => ({ id: e.id, from: e.from, to: e.to, at: e.at.toISOString() })), game });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, undo };
}

/**
 * Recreates a deleted application with the same id, fields and history (APP-519, "Desfazer" after deleting). Refused when
 * the id is taken again, when the same job is already on the board (re-added meanwhile), or on the free plan when an
 * active application would pass the 15 active.
 */
/** restoreApplication adds `duplicate`: the same job is already back on the board. */
export type RestoreResult = ActionResult | { ok: false; error: "duplicate" };

export async function restoreApplication(token: string): Promise<RestoreResult> {
  const g = await guard();
  if (isErr(g)) return g;
  const u = verifyUndo<DeleteUndo>(token, "app-delete", g.accountId);
  if (!u || !isStatus(u.row.status)) return { ok: false, error: "invalid" };
  const r = u.row;
  if (await appDb().proApplication.findUnique({ where: { id: r.id }, select: { id: true } })) return { ok: false, error: "invalid" };
  if (r.jobSlug && (await appDb().proApplication.findFirst({ where: { accountId: g.accountId, jobSlug: r.jobSlug }, select: { id: true } }))) {
    return { ok: false, error: "duplicate" };
  }
  if (!g.paid && !isClosed(r.status) && !applicationRoom({ paid: false }, await activeApplications(g.accountId))) return { ok: false, error: "free_limit" };
  await appDb().$transaction([
    appDb().proApplication.create({
      data: {
        id: r.id,
        accountId: g.accountId,
        jobSlug: r.jobSlug,
        externalUrl: r.externalUrl,
        title: r.title,
        company: r.company,
        status: r.status,
        appliedAt: date(r.appliedAt),
        lastChangeAt: date(r.lastChangeAt) ?? new Date(),
        remindAt: date(r.remindAt),
        remindSentAt: date(r.remindSentAt),
        eventAt: date(r.eventAt),
        eventKind: r.eventKind,
        cvVersionId: r.cvVersionId,
        notes: r.notes,
        source: r.source,
        createdAt: date(r.createdAt) ?? new Date(),
        preparedAt: date(r.preparedAt),
        preparedMessage: r.preparedMessage,
        ...(r.preparedRate != null ? { preparedRate: r.preparedRate as object } : {}),
      },
    }),
    appDb().proApplicationEvent.createMany({ data: u.events.map((e) => ({ id: e.id, applicationId: r.id, from: e.from, to: e.to, at: date(e.at) ?? new Date() })) }),
  ]);
  if (u.game?.length) await gameRestoreRows(g.accountId, u.game, g.game).catch(() => undefined);
  return done(r.id);
}

// ---------------------------------------------------------------------------------------------------------------
// App v2 (APP-520): the application panel opens at once with the row's data and loads the rest in one call.
// ---------------------------------------------------------------------------------------------------------------

export type ApplicationPanelData = {
  ok: true;
  /** History, oldest first. */
  events: { id: string; from: string | null; to: ApplicationStatus; at: string }[];
  /** The CV version sent with it; `deleted` when the version no longer exists. */
  cv: { id: string; label: string | null; deleted: boolean } | null;
  /** The account's CV versions, newest first (to link one). */
  cvs: { id: string; label: string }[];
  notes: string | null;
  appliedAt: string | null;
  /** Automatic "no reply" reminder (Applied only). */
  remindAt: string | null;
  eventAt: string | null;
  eventKind: "INTERVIEW" | "TEST" | null;
};

/** Everything the panel shows beyond the row: history, linked CV, CV versions, reminder dates. */
export async function applicationPanelData(id: string): Promise<ApplicationPanelData | Extract<ActionResult, { ok: false }>> {
  const g = await guard();
  if (isErr(g)) return g as Extract<ActionResult, { ok: false }>;
  if (typeof id !== "string" || id.length > 40) return { ok: false, error: "invalid" };
  const row = await own(g.accountId, id);
  if (!row) return { ok: false, error: "not_found" };
  const [events, cvs] = await Promise.all([
    appDb().proApplicationEvent.findMany({ where: { applicationId: id }, orderBy: { at: "asc" } }),
    appDb().cvVersion.findMany({ where: { accountId: g.accountId }, orderBy: { updatedAt: "desc" }, select: { id: true, label: true }, take: 50 }),
  ]);
  const linked = row.cvVersionId ? cvs.find((v) => v.id === row.cvVersionId) : undefined;
  return {
    ok: true,
    events: events.filter((e) => isStatus(e.to)).map((e) => ({ id: e.id, from: e.from, to: e.to as ApplicationStatus, at: e.at.toISOString() })),
    cv: row.cvVersionId ? { id: row.cvVersionId, label: linked?.label ?? null, deleted: !linked } : null,
    cvs,
    notes: row.notes,
    appliedAt: iso(row.appliedAt),
    remindAt: row.status === "APPLIED" ? iso(row.remindAt) : null,
    eventAt: iso(row.eventAt),
    eventKind: row.eventKind === "TEST" ? "TEST" : row.eventKind === "INTERVIEW" ? "INTERVIEW" : null,
  };
}
