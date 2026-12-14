import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type { Job, JobTranslation } from "@prisma/client";
import { Prisma } from "@/generated/prisma-supabase";
import { usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { sdb } from "@/lib/supabase-db";

const LOCAL = ["127.0.0.1", "localhost", "[::1]"];
const urlOf = (raw: string | undefined) => {
  try {
    return new URL(raw ?? "");
  } catch {
    return null;
  }
};

/**
 * Whether the jobs mirror (MySQL → Supabase, read-only on MySQL) runs. Two ways in:
 * - the local app PostgreSQL integration (`usingAppPostgres()`, dev and rehearsal);
 * - `JOBS_MIRROR=1` (checklist phase B): production keeps APP_DB=mysql, so the app stays on MySQL and only the
 *   `JobMirror` / `JobTranslationMirror` tables in Supabase are written. Needs a postgres SUPABASE_DB_URL and a local MySQL source.
 */
export function jobsMirrorEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.JOBS_MIRROR === "1") {
    const target = urlOf(env.SUPABASE_DB_URL);
    const source = urlOf(env.DATABASE_URL);
    return !!target && ["postgresql:", "postgres:"].includes(target.protocol) && !!source && source.protocol === "mysql:" && LOCAL.includes(source.hostname);
  }
  return usingAppPostgres();
}

function requireMirror() {
  if (!jobsMirrorEnabled()) throw new Error("Jobs mirror is off: set JOBS_MIRROR=1 or enable the local app PostgreSQL integration");
  const source = urlOf(process.env.DATABASE_URL);
  if (!source || source.protocol !== "mysql:" || !LOCAL.includes(source.hostname)) {
    throw new Error("Job mirror sync requires a local MySQL source");
  }
}

/** A slow or unreachable Supabase must never hold up a job write on the site: give up after this and let the cron repair it. */
const INCREMENTAL_TIMEOUT_MS = 5_000;

type SourceJob = Job & { translations: JobTranslation[] };

/** Batch size for one mirror transaction: 3 round trips per batch instead of 3 per job (≈0.2 s per job from Lisbon). */
const BATCH = 100;

/**
 * Replace the mirror rows of these jobs with the given source rows (deletes cascade to translations). Rows elsewhere with the
 * same slug are removed first: a unique source slug may have been reused after a missed deletion.
 */
async function writeMirrorBatch(tx: Prisma.TransactionClient, jobs: SourceJob[], ids: string[]) {
  const slugs = jobs.map((j) => j.slug);
  await tx.jobMirror.deleteMany({ where: { OR: [{ id: { in: ids } }, { slug: { in: slugs } }] } });
  if (!jobs.length) return;
  await tx.jobMirror.createMany({
    data: jobs.map(({ translations: _t, meta, facts, ...job }) => ({
      ...job,
      meta: meta === null ? Prisma.DbNull : (meta as Prisma.InputJsonValue),
      facts: facts == null ? Prisma.DbNull : (facts as Prisma.InputJsonValue),
    })),
  });
  const translations = jobs.flatMap((j) => j.translations);
  if (translations.length) await tx.jobTranslationMirror.createMany({ data: translations });
}

function mirrorTransaction<T>(callback: (tx: Prisma.TransactionClient) => Promise<T>) {
  requireMirror();
  return sdb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('soji_jobs_mirror'))`;
    return callback(tx);
  }, { timeout: 120_000, maxWait: 10_000 });
}

/** Update after the MySQL commit. The shared lock orders incremental writes and reconciliation. */
export async function syncChangedJobs(where: import("@prisma/client").Prisma.JobWhereInput, deletedIds: string[] = []) {
  return mirrorTransaction(async (tx) => {
    const jobs = await prisma.job.findMany({ where, include: { translations: true } });
    await writeMirrorBatch(tx, jobs, [...new Set([...jobs.map((j) => j.id), ...deletedIds])]);
  });
}

export function syncJob(id: string) {
  return syncChangedJobs({ id }, [id]);
}

/** The source write is already committed. The periodic reconciliation repairs a missed mirror write. */
export async function mirrorAfterJobWrite(where: import("@prisma/client").Prisma.JobWhereInput, deletedIds: string[] = []) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (!jobsMirrorEnabled()) return;
    const sync = syncChangedJobs(where, deletedIds);
    sync.catch(() => console.error("[jobs-mirror] incremental sync failed"));
    await Promise.race([sync, new Promise((resolve) => (timer = setTimeout(resolve, INCREMENTAL_TIMEOUT_MS)))]);
  } catch {
    console.error("[jobs-mirror] incremental sync failed");
  } finally {
    clearTimeout(timer);
  }
}

type MirrorText = { id: string; jobId: string; locale: string; title: string; description: string; summary: string };

const md5 = (text: string) => createHash("md5").update(text, "utf8").digest("hex");
const byLocale = <T extends { locale: string }>(rows: T[]) => [...rows].sort((a, b) => (a.locale < b.locale ? -1 : a.locale > b.locale ? 1 : 0));

/** A MySQL job as the reconciliation compares it: every field, with description and summary as md5 hex (like the mirror query). */
export function sourceFingerprint(job: SourceJob) {
  return { ...job, translations: byLocale(job.translations.map((t) => ({ id: t.id, jobId: t.jobId, locale: t.locale, title: t.title, description: md5(t.description), summary: md5(t.summary) }))) };
}

/** Mirror jobs joined with their hashed translations, in the same shape as `sourceFingerprint`. */
export function mirrorFingerprints<J extends { id: string; slug: string }>(jobs: J[], texts: MirrorText[]) {
  const grouped = new Map<string, MirrorText[]>();
  for (const t of texts) grouped.set(t.jobId, [...(grouped.get(t.jobId) ?? []), { id: t.id, jobId: t.jobId, locale: t.locale, title: t.title, description: t.description, summary: t.summary }]);
  return jobs.map((job) => ({ ...job, translations: byLocale(grouped.get(job.id) ?? []) }));
}

/**
 * Reconcile the whole mirror with MySQL, including closed vacancies and deletions. The snapshot only decides which ids differ;
 * each batch re-reads those jobs from MySQL inside the lock, so a newer incremental write is never overwritten by older data.
 * Batches keep every transaction short, so the first full copy (hundreds of jobs) does not hit the transaction timeout.
 */
export async function syncJobsMirror() {
  requireMirror();
  const source: SourceJob[] = await prisma.$transaction((mysql) => mysql.job.findMany({
    include: { translations: { orderBy: { locale: "asc" } } },
    orderBy: { id: "asc" },
  }), { isolationLevel: "RepeatableRead" });
  const byId = new Map(source.map((job) => [job.id, job.slug]));
  // Egress (Supabase usage alert 2026-11-26): never pull the long texts back. The mirror sends md5 of description and summary
  // (32 characters each) and the MySQL side is hashed the same way here, so the comparison stays exact.
  const [jobs, texts] = await Promise.all([
    sdb().jobMirror.findMany(),
    sdb().$queryRaw<MirrorText[]>`SELECT "id", "jobId", "locale", "title", md5("description") AS "description", md5("summary") AS "summary" FROM "JobTranslationMirror"`,
  ]);
  const existing = mirrorFingerprints(jobs, texts);
  const current = new Map(existing.map((job) => [job.id, job]));
  const stale = existing.filter((job) => byId.get(job.id) !== job.slug).map((job) => job.id);
  const changed = source.filter((job) => !isDeepStrictEqual(current.get(job.id), sourceFingerprint(job))).map((job) => job.id);
  const ids = [...new Set([...stale, ...changed])];
  for (let i = 0; i < ids.length; i += BATCH) {
    const batch = ids.slice(i, i + BATCH);
    await mirrorTransaction(async (tx) => {
      const fresh = await prisma.job.findMany({ where: { id: { in: batch } }, include: { translations: { orderBy: { locale: "asc" } } } });
      await writeMirrorBatch(tx, fresh, batch);
    });
  }
  return { copied: changed.length, removed: existing.filter((job) => !byId.has(job.id)).length };
}

/**
 * The periodic safety net: job writes already sync the mirror right away, and the App reads jobs from MySQL, so one full
 * reconciliation a day is enough.
 */
export const RECONCILE_EVERY_MS = 24 * 3_600_000;
const RECONCILE_KEY = "jobs_mirror_reconciled_at";
let lastReconcile = 0;

/** Pure: whether a reconciliation is due, given the last run (ms, 0 = never). */
export const reconcileDue = (last: number, now: number) => !(last > 0 && now - last < RECONCILE_EVERY_MS);

/**
 * Called from the frequent cron: runs `syncJobsMirror` at most once per RECONCILE_EVERY_MS. The last run is stored in the
 * website's MySQL settings, not only in memory: Hostinger restarts the Node process often, and an in-memory timer made the
 * reconciliation run ~107 times a day (2.5 MB of Supabase egress each, ~80% of the 2026-12 overrun).
 */
export async function reconcileJobsMirrorIfDue(now = Date.now()) {
  if (!reconcileDue(lastReconcile, now)) return { skipped: true as const };
  const row = await prisma.appSetting.findUnique({ where: { key: RECONCILE_KEY } }).catch(() => null);
  const stored = row ? Date.parse(row.value) : 0;
  if (!reconcileDue(Number.isFinite(stored) ? stored : 0, now)) {
    lastReconcile = stored;
    return { skipped: true as const };
  }
  // Claim the run before it starts, so a second process (or a restart mid-run) does not start another one.
  lastReconcile = now;
  await prisma.appSetting.upsert({ where: { key: RECONCILE_KEY }, update: { value: new Date(now).toISOString() }, create: { key: RECONCILE_KEY, value: new Date(now).toISOString() } });
  return syncJobsMirror();
}
