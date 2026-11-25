import type { Prisma } from "@prisma/client";
import { appDb, usingAppPostgres } from "@/lib/app/db";
import { getAppSettings } from "@/lib/app/settings";
import { getEntitlement, type Entitlement } from "@/lib/app/entitlements";
import { appLocale, appPath } from "@/lib/app/copy";
import { JOBPREP_COPY } from "@/lib/app/copy-jobprep";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { buildBaseDoc } from "@/lib/app/base-cv";
import { docForAgent, quotaWeek, REVIEWABLE_SOURCES } from "@/lib/app/cv-ai/core";
import { canApply } from "@/lib/app/eligibility";
import { notify } from "@/lib/app/notifications";
import { safeScore } from "@/lib/app/cv-score";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { getJobBySlug } from "@/lib/jobs";
import { getTechJob, countryList } from "@/lib/tech-jobs/queries";
import { parseTechRowSlug, techLocation } from "@/lib/app/tech-feed";
import { techTextToMarkdown } from "@/lib/app/job-detail";
import { entrySlug } from "@/lib/app/preparation";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";
import { sendOwnerAlert } from "@/lib/cv/emails";
import { absoluteUrl } from "@/lib/site";
import { docToText, type CvDoc } from "@/lib/cv/render";
import { CV_SECTION_LABELS, isCvDocLocale } from "@/lib/cv/cv-options";
import { JOB_PREP_COUNTED, MAX_ATTEMPTS, NOTE_MAX_CHARS, jobPrepAllowance, validateJobPrep, type JobPrepStatus } from "./core";
import { callJobPrep } from "./ai";

/**
 * "Prepare CV and message with AI" (audit 2026-11-25 step 4). The request is stored first (it holds the person's allowance), then
 * run right away by the API worker; a cron picks up anything left queued (no key yet, rate limit, restart). Nothing runs while
 * the switch `job_prep_enabled` is off.
 */
const asDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const LEASE_MS = 5 * 60_000;
const JOB_TEXT_MAX = 12_000;

export type JobPrepError = "disabled" | "quota" | "not_found" | "not_eligible" | "contact_in_text" | "no_profile" | "invalid";

/** Allowance for the panel: how many are left and the limit (trial: total of the free week; paid: this week). */
export async function jobPrepUsage(accountId: string, ent: Entitlement, now: Date) {
  const [week, total] = await Promise.all([
    appDb().jobPrep.count({ where: { accountId, weekOf: asDate(quotaWeek(now)), status: { in: JOB_PREP_COUNTED } } }),
    appDb().jobPrep.count({ where: { accountId, status: { in: JOB_PREP_COUNTED } } }),
  ]);
  return { ...jobPrepAllowance({ paid: ent.paid, trial: ent.trialLimited }, { week, trial: total }), trial: ent.trialLimited };
}

type JobSource = { title: string; company: string; text: string; tech: boolean; externalUrl: string | null; elig: ReturnType<typeof canApply> | null };

/** The role as the worker reads it, plus the eligibility the list shows (the server re-checks it). */
async function jobSource(jobRef: string, locale: string, early: boolean, profile: { country: string | null; workAuth: unknown; languages: unknown } | null): Promise<JobSource | null> {
  const tech = parseTechRowSlug(jobRef);
  if (tech) {
    const t = await getTechJob(tech);
    if (!t || t.closedAt) return null;
    const location = techLocation(countryList(t.countries));
    return {
      title: t.title, company: t.company, tech: true, externalUrl: t.url,
      text: `${t.title} · ${t.company} · ${location || t.location}\n\n${techTextToMarkdown(t.description)}`.slice(0, JOB_TEXT_MAX),
      elig: profile ? canApply({ location, remote: true, languages: [], meta: null }, profile, { platform: false }) : null,
    };
  }
  const slug = entrySlug(jobRef);
  const j = slug ? await getJobBySlug(slug, locale) : null;
  if (!j || !j.active || (j.earlyUntil && !early)) return null;
  const en = j.translations.find((t) => t.locale === "en");
  const tr = j.translation ?? en;
  return {
    title: tr?.title ?? j.slug, company: j.company, tech: false, externalUrl: null,
    text: `${tr?.title ?? j.slug} · ${j.company} · ${j.location}\n\n${tr?.description ?? ""}`.slice(0, JOB_TEXT_MAX),
    elig: profile ? canApply(j, profile) : null,
  };
}

async function lockAccount(tx: Prisma.TransactionClient, accountId: string) {
  if (usingAppPostgres()) await tx.$queryRaw`SELECT id FROM "AcademyLearner" WHERE id = ${accountId} FOR UPDATE`;
  else await tx.$queryRaw`SELECT id FROM AcademyLearner WHERE id = ${accountId} FOR UPDATE`;
}

/**
 * Stores one request. The same role asked again (and not failed) returns the existing preparation and costs nothing. The account
 * row is locked so two clicks cannot both pass the allowance.
 */
export async function requestJobPrep(
  account: { id: string; locale: string },
  ent: Entitlement,
  input: { jobRef: string; versionId?: string | null; note?: string | null },
  now: Date,
): Promise<{ ok: true; id: string; existing: boolean } | { ok: false; error: JobPrepError }> {
  if (!(await getAppSettings()).jobPrepEnabled) return { ok: false, error: "disabled" };
  const l = appLocale(account.locale);
  const note = (input.note ?? "").trim().slice(0, NOTE_MAX_CHARS) || null;
  const profile = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { country: true, workAuth: true, languages: true } });
  const job = await jobSource(input.jobRef, l, ent.paid, profile);
  if (!job) return { ok: false, error: "not_found" };
  if (job.elig?.status === "no") return { ok: false, error: "not_eligible" };

  // Source CV: the version the person picked, else the newest reviewable one, else a new base version from the profile.
  let version = input.versionId
    ? await appDb().cvVersion.findFirst({ where: { id: input.versionId, accountId: account.id, source: { in: REVIEWABLE_SOURCES } } })
    : await appDb().cvVersion.findFirst({ where: { accountId: account.id, source: { in: REVIEWABLE_SOURCES } }, orderBy: { updatedAt: "desc" } });
  if (input.versionId && !version) return { ok: false, error: "invalid" };
  if (!version) {
    const base = await buildBaseDoc(account.id, l);
    if (!base.experience.length && !base.summary) return { ok: false, error: "no_profile" };
    version = await appDb().cvVersion.create({ data: { accountId: account.id, label: "CV", source: "BASE", locale: l, doc: base as unknown as Prisma.InputJsonValue } });
  }
  const parsed = cvDocSchema.safeParse(version.doc);
  if (!parsed.success) return { ok: false, error: "invalid" };
  if (!docForAgent(parsed.data as CvDoc)) return { ok: false, error: "contact_in_text" };

  const weekOf = asDate(quotaWeek(now));
  return appDb().$transaction(async (tx) => {
    await lockAccount(tx, account.id);
    const existing = await tx.jobPrep.findFirst({ where: { accountId: account.id, jobRef: input.jobRef, status: { in: JOB_PREP_COUNTED } }, orderBy: { createdAt: "desc" } });
    if (existing) return { ok: true as const, id: existing.id, existing: true };
    const [week, total] = await Promise.all([
      tx.jobPrep.count({ where: { accountId: account.id, weekOf, status: { in: JOB_PREP_COUNTED } } }),
      tx.jobPrep.count({ where: { accountId: account.id, status: { in: JOB_PREP_COUNTED } } }),
    ]);
    if (jobPrepAllowance({ paid: ent.paid, trial: ent.trialLimited }, { week, trial: total }).left <= 0) return { ok: false as const, error: "quota" as const };

    // The role goes on the board as Saved right away, so the person finds it there while it is being prepared.
    let app = await tx.proApplication.findFirst({ where: { accountId: account.id, jobSlug: input.jobRef }, orderBy: { createdAt: "asc" } });
    if (!app) {
      app = await tx.proApplication.create({
        data: { accountId: account.id, jobSlug: input.jobRef, externalUrl: job.externalUrl, title: job.title.slice(0, 200), company: job.company.slice(0, 120), status: "SAVED", source: "SITE" },
      });
      await tx.proApplicationEvent.create({ data: { applicationId: app.id, from: null, to: "SAVED" } });
    }
    const row = await tx.jobPrep.create({
      data: { accountId: account.id, jobRef: input.jobRef, jobTitle: job.title.slice(0, 300), company: job.company.slice(0, 160), versionId: version!.id, note, status: "QUEUED", weekOf, applicationId: app.id },
    });
    return { ok: true as const, id: row.id, existing: false };
  });
}

/** Runs one request (from the action right after the click, or from the cron). Safe to call twice: only one run claims it. */
export async function runJobPrep(id: string, now = new Date()): Promise<JobPrepStatus | "skipped"> {
  if (!(await getAppSettings()).jobPrepEnabled) return "skipped";
  const claimed = await appDb().jobPrep.updateMany({
    where: { id, OR: [{ status: "QUEUED" }, { status: "RUNNING", leaseUntil: { lt: now } }] },
    data: { status: "RUNNING", leaseUntil: new Date(now.getTime() + LEASE_MS) },
  });
  if (!claimed.count) return "skipped";
  const row = (await appDb().jobPrep.findUnique({ where: { id } }))!;
  const end = async (status: "FAILED" | "QUEUED", error: string, extra: Prisma.JobPrepUpdateInput = {}) => {
    const failed = status === "FAILED" || row.attempts + 1 >= MAX_ATTEMPTS;
    await appDb().jobPrep.update({
      where: { id },
      data: { status: failed ? "FAILED" : "QUEUED", attempts: { increment: 1 }, leaseUntil: null, error: error.slice(0, 500), ...(failed ? { finishedAt: new Date() } : {}), ...extra },
    });
    return failed ? ("FAILED" as const) : ("QUEUED" as const);
  };

  const acc = await appDb().academyLearner.findUnique({ where: { id: row.accountId } });
  if (!acc || acc.deletedAt || !getEntitlement(acc, now).paid) return end("FAILED", "plan_changed");
  const l = appLocale(acc.locale);
  const src = await appDb().cvVersion.findFirst({ where: { id: row.versionId, accountId: row.accountId } });
  const parsed = src ? cvDocSchema.safeParse(src.doc) : null;
  const source = parsed?.success ? (parsed.data as CvDoc) : null;
  const forAgent = source ? docForAgent(source) : null;
  if (!src || !source || !forAgent) return end("FAILED", src ? "contact_in_text" : "source_deleted");
  const job = await jobSource(row.jobRef, l, true, null);
  if (!job) return end("FAILED", "job_closed");

  const call = await callJobPrep({ doc: forAgent, docLanguage: src.locale, messageLanguage: l, job: { title: job.title, company: job.company, text: job.text }, note: row.note });
  const usage = { model: call.model, inputTokens: (row.inputTokens ?? 0) + call.inputTokens, outputTokens: (row.outputTokens ?? 0) + call.outputTokens };
  if (!call.ok) {
    // No key yet or a transient API error: back to the queue without spending an attempt, so the cron retries later.
    if (call.error === "no_api_key") {
      await appDb().jobPrep.update({ where: { id }, data: { status: "QUEUED", leaseUntil: null, error: "no_api_key" } });
      return "QUEUED";
    }
    return end(call.retry ? "QUEUED" : "FAILED", call.error, usage);
  }
  const v = validateJobPrep(call.output, source, job.text);
  if (!v.ok) {
    if (v.injection) {
      await sendOwnerAlert("[SOJI App] Job prep: possible instructions in a CV or ad", `Job prep ${id} (account ${row.accountId}, role ${row.jobRef}) was rejected: instructions inside the CV or the ad. Nothing was saved.`).catch(() => undefined);
      return end("FAILED", "injection", usage);
    }
    return end("QUEUED", `invalid: ${v.issues.join(",")}`, usage);
  }

  const ctx = await loadScoreCtx(row.accountId);
  const score = safeScore(v.cv, { name: acc.name || undefined, email: acc.email }, src.locale, ctx);
  await appDb().$transaction(async (tx) => {
    const version = await tx.cvVersion.create({
      data: {
        accountId: row.accountId, label: `${row.jobTitle} · ${row.company}`.slice(0, 80), source: "AI_JOB", jobId: row.jobRef, locale: src.locale,
        doc: v.cv as unknown as Prisma.InputJsonValue, template: src.template, score, scoreAt: score === null ? null : now, parentId: src.id,
      },
    });
    await tx.jobPrep.update({
      where: { id },
      data: { status: "READY", resultVersionId: version.id, message: v.message, report: { notes: v.notes } as unknown as Prisma.InputJsonValue, error: null, leaseUntil: null, finishedAt: new Date(), ...usage },
    });
    if (row.applicationId) {
      await tx.proApplication.updateMany({ where: { id: row.applicationId, accountId: row.accountId }, data: { cvVersionId: version.id, preparedMessage: v.message, preparedAt: new Date() } });
    }
  });

  const c = JOBPREP_COPY[l];
  const href = appPath(l, `/jobs?job=${encodeURIComponent(row.jobRef)}`);
  await notify(row.accountId, "JOB_PREP_READY", c.ready.bell, { body: `${row.jobTitle} · ${row.company}`, href }).catch(() => undefined);
  const fill = (s: string) => s.replace("{title}", row.jobTitle).replace("{company}", row.company);
  const { html, text } = renderAppEmail({ locale: l, heading: c.ready.heading, body: fill(c.ready.body), button: { label: c.ready.button, href: absoluteUrl(href) } });
  await sendTransactional({ to: acc.email, subject: fill(c.ready.subject), html, text, tag: "job_prep_ready", locale: l }).catch(() => undefined);
  return "READY";
}

/** Cron: requests left in the queue (no key at the time, a transient error, a restart). Oldest first, a few per call. */
export async function runQueuedJobPreps(now = new Date(), limit = 5) {
  if (!(await getAppSettings()).jobPrepEnabled) return { ran: 0, note: "off" };
  const rows = await appDb().jobPrep.findMany({
    where: { OR: [{ status: "QUEUED", createdAt: { lt: new Date(now.getTime() - 30_000) } }, { status: "RUNNING", leaseUntil: { lt: now } }] },
    orderBy: { createdAt: "asc" }, take: limit, select: { id: true },
  });
  const results: Record<string, number> = {};
  for (const r of rows) {
    const s = await runJobPrep(r.id, now);
    results[s] = (results[s] ?? 0) + 1;
  }
  return { ran: rows.length, ...results };
}

/** The person's preparation for one role (newest), for the panel. */
export async function jobPrepFor(accountId: string, jobRef: string) {
  const row = await appDb().jobPrep.findFirst({ where: { accountId, jobRef }, orderBy: { createdAt: "desc" } });
  if (!row) return null;
  const version = row.resultVersionId ? await appDb().cvVersion.findFirst({ where: { id: row.resultVersionId, accountId }, select: { id: true, doc: true, locale: true } }) : null;
  const doc = version ? (cvDocSchema.safeParse(version.doc).data as CvDoc | undefined) : undefined;
  const notes = Array.isArray((row.report as { notes?: unknown } | null)?.notes) ? ((row.report as { notes: string[] }).notes) : [];
  return {
    id: row.id,
    status: row.status as JobPrepStatus,
    message: row.message,
    notes,
    versionId: version?.id ?? null,
    cvText: doc && version ? docToText(doc, {}, undefined, CV_SECTION_LABELS[isCvDocLocale(version.locale) ? version.locale : "en"]) : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** CV versions the person can start from (the newest first). */
export const prepSourceVersions = (accountId: string) =>
  appDb().cvVersion.findMany({ where: { accountId, source: { in: REVIEWABLE_SOURCES } }, orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, label: true } });

/** Rows in the jobs list that have a preparation (any status but failed), for the "Prepared" filter and the dot. */
export async function preparedRefs(accountId: string) {
  const rows = await appDb().jobPrep.findMany({ where: { accountId, status: { in: JOB_PREP_COUNTED } }, select: { jobRef: true, status: true } });
  return Object.fromEntries(rows.map((r) => [r.jobRef, r.status as JobPrepStatus]));
}
