"use server";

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

/**
 * Applications board actions (APP-070). Every action: signed in + `applications:edit` (paid plans) + the row belongs to the account.
 * Results are plain objects so client components can show a toast; nothing throws to the browser.
 */
export type ActionResult = { ok: true; id?: string } | { ok: false; error: "signed_out" | "forbidden" | "not_found" | "invalid" | "free_limit" };

const activeApplications = (accountId: string) =>
  appDb().proApplication.count({ where: { accountId, status: { notIn: CLOSED_APPLICATION_STATUSES } } });

async function guard(): Promise<{ accountId: string; paid: boolean } | ActionResult> {
  try {
    const { account, ent } = await requireFeature("applications", "edit");
    return { accountId: account.id, paid: ent.paid };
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
}): Promise<ActionResult> {
  const g = await guard();
  if (isErr(g)) return g;
  // Free plan: up to 15 active applications (Pedro 2026-11-25). Updating one already on the board is always fine.
  if (!g.paid && input.jobSlug) {
    const known = await appDb().proApplication.findFirst({ where: { accountId: g.accountId, jobSlug: input.jobSlug }, select: { id: true } });
    if (!known && !applicationRoom({ paid: false }, await activeApplications(g.accountId))) return { ok: false, error: "free_limit" };
  } else if (!g.paid && !applicationRoom({ paid: false }, await activeApplications(g.accountId))) return { ok: false, error: "free_limit" };
  const cvVersionId =
    input.cvVersionId && (await appDb().cvVersion.findFirst({ where: { id: input.cvVersionId, accountId: g.accountId }, select: { id: true } })) ? input.cvVersionId : null;
  const status: ApplicationStatus = input.status === "APPLIED" ? "APPLIED" : "SAVED";
  const now = new Date();
  let title = (input.title ?? "").trim().slice(0, 200);
  let company = (input.company ?? "").trim().slice(0, 120) || null;
  let jobSlug: string | null = null;
  let externalUrl: string | null = null;

  const techSlug = input.jobSlug ? parseTechRowSlug(input.jobSlug) : null;
  if (techSlug) {
    // Tech & Startups role (audit 2026-11-25, step 3): tracked as "tech:<slug>", linked to the employer's posting.
    const t = await prisma.techJob.findUnique({ where: { slug: techSlug }, select: { slug: true, title: true, company: true, url: true } });
    if (!t) return { ok: false, error: "not_found" };
    const rowSlug = techRowSlug(t.slug);
    const existing = await appDb().proApplication.findFirst({ where: { accountId: g.accountId, jobSlug: rowSlug } });
    if (existing) return status === "APPLIED" ? changeStatus(existing.id, "APPLIED") : { ok: true, id: existing.id };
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
      return status === "APPLIED" ? changeStatus(existing.id, "APPLIED") : { ok: true, id: existing.id };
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
  await appDb().proApplicationEvent.create({ data: { applicationId: row.id, from: null, to: status } });
  return done(row.id);
}

export async function changeStatus(id: string, to: string): Promise<ActionResult> {
  const g = await guard();
  if (isErr(g)) return g;
  if (!isStatus(to)) return { ok: false, error: "invalid" };
  const row = await own(g.accountId, id);
  if (!row) return { ok: false, error: "not_found" };
  const patch = statusPatch(row, to, new Date());
  if (!patch) return { ok: true, id };
  await appDb().$transaction([
    appDb().proApplication.update({ where: { id }, data: patch }),
    appDb().proApplicationEvent.create({ data: { applicationId: id, from: row.status, to } }),
  ]);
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
  await appDb().$transaction([appDb().proApplicationEvent.deleteMany({ where: { applicationId: id } }), appDb().proApplication.delete({ where: { id } })]);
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
