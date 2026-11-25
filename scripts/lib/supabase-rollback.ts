import { Prisma as MySQL } from "@prisma/client";
import { cvHash, getCv } from "@/lib/app/cv-storage";
import { flushAdminAuditOutbox } from "@/lib/admin/app-audit";
import { prisma } from "@/lib/prisma";
import { sdb } from "@/lib/supabase-db";
import { canonical, rehearsalServices, requireLocalRehearsal, tablePlan } from "./supabase-rehearsal";
import { usingAppPostgres } from "@/lib/app/db";
import { readMaintenance } from "@/lib/app/maintenance";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** The exact confirmation a production rollback needs, on top of the cutover switch and maintenance (when writing). */
export const PROD_ROLLBACK_CONFIRMATION = "copy-supabase-back-to-mysql";

/**
 * Local rehearsal databases always; production only with APP_DB_PROD_ALLOWED=1 (the App is on Supabase), the explicit
 * SOJI_ROLLBACK_PROD confirmation and, for a real copy, App maintenance on so nothing writes while it runs.
 */
export async function requireRollbackTarget(dryRun: boolean, env: NodeJS.ProcessEnv = process.env) {
  try {
    requireLocalRehearsal();
    return "local" as const;
  } catch {
    if (env.SOJI_ROLLBACK_PROD !== PROD_ROLLBACK_CONFIRMATION || env.APP_DB_PROD_ALLOWED !== "1" || !usingAppPostgres()) {
      throw new Error(`Rollback outside the local rehearsal needs APP_DB_PROD_ALLOWED=1, APP_DB=supabase and SOJI_ROLLBACK_PROD=${PROD_ROLLBACK_CONFIRMATION}`);
    }
    if (!dryRun && !(await readMaintenance(0)).on) throw new Error("Turn App maintenance on before a production rollback copy");
    return "production" as const;
  }
}

async function rollbackServices(dryRun: boolean) {
  if ((await requireRollbackTarget(dryRun)) === "local") return rehearsalServices();
  const { data, error } = await supabaseAdmin().storage.getBucket("cv-files");
  if (error || !data || data.public) throw new Error("Private bucket cv-files is unavailable");
}

/**
 * Rollback after the cutover (APP-137): MySQL becomes again an exact copy of what the App wrote on Supabase, so going back to
 * APP_DB=mysql keeps every history written after the cutover (tickets, invitations, offered PRO, finance, audit receipts).
 *
 * - Pending vs done: the audit outbox is flushed first (receipts of actions already applied); rows are upserted by id; rows
 *   erased on Supabase after the cutover (account deletion) are deleted from MySQL too, children before parents.
 * - Accounts are never deleted (erasure anonymises them, on both sides).
 * - Passwords: MySQL keeps the scrypt hash only while LegacyCredential still holds it (the person never signed in on Supabase).
 *   Anyone who signed in or registered on Supabase may have another password there, so the MySQL hash is cleared and the
 *   person uses "forgot password". Supabase Auth itself is left untouched.
 * - Job mirrors are skipped: MySQL stays their source.
 * dryRun (default) only counts what would change.
 */
type Row = Record<string, unknown>;
type Plan = ReturnType<typeof tablePlan>[number];
type Delegate = {
  findMany(args: object): Promise<Row[]>;
  createMany(args: { data: Row[] }): Promise<{ count: number }>;
  update(args: { where: Row; data: Row }): Promise<Row>;
  deleteMany(args: { where: Row }): Promise<{ count: number }>;
};
const delegate = (client: unknown, model: string) => (client as Record<string, Delegate>)[model[0].toLowerCase() + model.slice(1)];

function mysqlPayload(table: Plan, row: Row): Row {
  return Object.fromEntries(table.columns.filter((f) => f.name !== table.key).map((field) => {
    const value = row[field.name];
    if (field.type === "Json" && value === null) return [field.name, field.isRequired ? MySQL.JsonNull : MySQL.DbNull];
    if (field.type === "Decimal" && value !== null && value !== undefined) return [field.name, String(value)];
    return [field.name, value];
  }));
}
const same = (table: Plan, a: Row, b: Row) => {
  const pick = (r: Row) => JSON.stringify(canonical(Object.fromEntries(table.columns.map((f) => [f.name, r[f.name]]))));
  return pick(a) === pick(b);
};

async function* targetPages(table: Plan) {
  const db = delegate(sdb(), table.target.name);
  let after: unknown;
  for (;;) {
    const batch = await db.findMany({
      take: 500, orderBy: { [table.key]: "asc" }, ...(after === undefined ? {} : { cursor: { [table.key]: after }, skip: 1 }),
      select: Object.fromEntries(table.columns.map((f) => [f.name, true])),
    });
    if (!batch.length) return;
    yield batch;
    after = batch[batch.length - 1][table.key];
  }
}

export async function rollbackTables(report: (row: object) => void, opts: { dryRun?: boolean } = {}) {
  const dryRun = opts.dryRun !== false;
  await rollbackServices(dryRun);
  const receipts = dryRun ? { copied: 0 } : await flushAdminAuditOutbox(10_000);
  report({ step: "audit outbox", copied: receipts.copied, pending: await sdb().adminAuditOutbox.count() });

  const plan = tablePlan().filter((t) => t.source.name === t.target.name);
  const kept = new Map<string, Set<unknown>>();
  for (const table of plan) {
    const mysql = delegate(prisma, table.source.name);
    const keys = new Set<unknown>();
    let created = 0, updated = 0, unchanged = 0;
    for await (const batch of targetPages(table)) {
      const existing = new Map((await mysql.findMany({
        where: { [table.key]: { in: batch.map((r) => r[table.key]) } },
        select: Object.fromEntries(table.columns.map((f) => [f.name, true])),
      })).map((r) => [r[table.key], r]));
      const fresh: Row[] = [];
      for (const row of batch) {
        keys.add(row[table.key]);
        if (table.source.name === "ProCvFile") {
          // Bytes live in Supabase Storage on that side; MySQL keeps them in the row.
          const file = await getCv(String(row.accountId), String(row.id));
          const before = await prisma.proCvFile.findUnique({ where: { id: String(row.id) }, select: { fileData: true } });
          if (before?.fileData && file && cvHash(before.fileData) === cvHash(file.fileData) && existing.has(row.id) && same(table, { ...row, fileData: null }, { ...existing.get(row.id)!, fileData: null })) { unchanged++; continue; }
          if (!dryRun && file) {
            const data = { ...mysqlPayload(table, row), fileData: Buffer.from(file.fileData) } as never;
            if (before) await prisma.proCvFile.update({ where: { id: String(row.id) }, data });
            else await prisma.proCvFile.create({ data: { id: String(row.id), ...(data as object) } as never });
          }
          if (before) updated++; else created++;
          continue;
        }
        const current = existing.get(row[table.key]);
        if (!current) fresh.push({ [table.key]: row[table.key], ...mysqlPayload(table, row) });
        else if (!same(table, row, current)) {
          if (!dryRun) await mysql.update({ where: { [table.key]: row[table.key] }, data: mysqlPayload(table, row) });
          updated++;
        } else unchanged++;
      }
      if (fresh.length && !dryRun) await mysql.createMany({ data: fresh });
      created += fresh.length;
    }
    kept.set(table.source.name, keys);
    report({ table: table.source.name, created, updated, unchanged });
  }

  // Erasures made on Supabase after the cutover: children first. Accounts are anonymised, never removed.
  for (const table of [...plan].reverse()) {
    if (table.source.name === "AcademyLearner") continue;
    const keys = kept.get(table.source.name)!;
    const mysql = delegate(prisma, table.source.name);
    const stale = (await mysql.findMany({ select: { [table.key]: true } })).map((r) => r[table.key]).filter((k) => !keys.has(k));
    if (stale.length && !dryRun) await mysql.deleteMany({ where: { [table.key]: { in: stale } } });
    if (stale.length) report({ table: table.source.name, deleted: stale.length });
  }

  // Passwords: keep the MySQL hash only where Supabase still has it untouched in LegacyCredential.
  const legacy = new Set((await sdb().legacyCredential.findMany({ select: { accountId: true } })).map((r) => r.accountId));
  const signedIn = (await sdb().academyLearner.findMany({ where: { authUserId: { not: null } }, select: { id: true } }))
    .map((r) => r.id).filter((id) => !legacy.has(id));
  const cleared = signedIn.length
    ? dryRun ? await prisma.academyLearner.count({ where: { id: { in: signedIn }, passwordHash: { not: null } } })
      : (await prisma.academyLearner.updateMany({ where: { id: { in: signedIn }, passwordHash: { not: null } }, data: { passwordHash: null } })).count
    : 0;
  report({ step: "passwords", keptLegacy: legacy.size, clearedForReset: cleared });
  return { dryRun };
}
