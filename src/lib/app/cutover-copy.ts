import { createHash } from "node:crypto";
import { Prisma as MySQL } from "@prisma/client";
import { Prisma as PostgreSQL } from "@/generated/prisma-supabase";
import { usingAppPostgres } from "@/lib/app/db";
import { cvHash, getCv, putCv } from "@/lib/app/cv-storage";
import { prisma } from "@/lib/prisma";
import { sdb } from "@/lib/supabase-db";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireLocalHttp, supabaseUrl } from "@/lib/supabase/env";
import { readMaintenance } from "@/lib/app/maintenance";
import { PROD_COPY_CONFIRMATION } from "./cutover-constants";

export { PROD_COPY_CONFIRMATION, CUTOVER_REPORT_KEY } from "./cutover-constants";

type Model = (typeof PostgreSQL.dmmf.datamodel.models)[number];
type Row = Record<string, unknown>;
type Table = { source: Model; target: Model; key: string; columns: Model["fields"] };
export class RehearsalError extends Error {}

type Rows = {
  count(): Promise<number>;
  findMany(args: object): Promise<Row[]>;
  createMany(args: { data: Row[]; skipDuplicates: true }): Promise<{ count: number }>;
};

const name = (model: string) => model[0].toLowerCase() + model.slice(1);
const mirrors: Record<string, string> = { JobMirror: "Job", JobTranslationMirror: "JobTranslation" };
const extraDependencies: Record<string, string[]> = {
  AcademyAttempt: ["AcademyModule"],
  AcademyCertificate: ["AcademyModule"],
  AiCvRequest: ["CvVersion"],
  HumanReview: ["CvVersion"],
  ProApplication: ["CvVersion", "JobMirror"],
  ProApplicationEvent: ["ProApplication"],
  ProWork: ["ProApplication"],
  ProSession: ["ProPlatform"],
  ProReminder: ["ProReminderCategory"],
  ProReminderOccurrence: ["ProReminder"],
  WeeklyMatchItem: ["WeeklyMatch", "CvVersion"],
};

export function tablePlan(opts: { mirrors?: boolean } = {}): Table[] {
  const source = new Map(MySQL.dmmf.datamodel.models.map((m) => [m.name, m]));
  const all = PostgreSQL.dmmf.datamodel.models.flatMap((target) => {
    if (opts.mirrors === false && mirrors[target.name]) return [];
    const original = source.get(mirrors[target.name] ?? target.name);
    if (!original) return [];
    const key = target.fields.find((field) => field.isId)?.name;
    if (!key || !original.fields.some((field) => field.isId && field.name === key)) {
      throw new RehearsalError(`Unsupported migration key in ${target.name}`);
    }
    const columns = target.fields.filter((f) => f.kind !== "object" && original.fields.some((x) => x.name === f.name && x.kind !== "object"));
    return [{ source: original, target, key, columns }];
  });
  const pending = new Map(all.map((table) => [table.target.name, table]));
  const plan: Table[] = [];
  while (pending.size) {
    const next = [...pending.values()].find(({ target }) => [
      ...target.fields.filter((f) => f.relationFromFields?.length).map((f) => f.type),
      ...(extraDependencies[target.name] ?? []),
    ].every((dep) => dep === target.name || !pending.has(dep)));
    if (!next) throw new RehearsalError("Migration dependency cycle");
    pending.delete(next.target.name);
    plan.push(next);
  }
  return plan;
}

function clientRows(client: typeof prisma | ReturnType<typeof sdb>, model: string): Rows {
  return (client as unknown as Record<string, Rows>)[name(model)];
}

/** Canonicalize driver values and JSON object key order before calculating checksums. */
export function canonical(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Uint8Array) return cvHash(value);
  if (typeof value === "bigint" || MySQL.Decimal.isDecimal(value)) return String(value);
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    const row = value as Row;
    return Object.fromEntries(Object.keys(row).sort().map((key) => [key, canonical(row[key])]));
  }
  return value;
}

function payload(table: Table, row: Row): Row {
  return Object.fromEntries(table.columns.map((field) => [
    field.name,
    field.type === "Json" && row[field.name] === null ? (field.isRequired ? PostgreSQL.JsonNull : PostgreSQL.DbNull) : row[field.name],
  ]));
}

function fingerprint(table: Table, row: Row) {
  return JSON.stringify(canonical(Object.fromEntries(table.columns.map((field) => [field.name, row[field.name]]))));
}

async function* pages(table: Table) {
  const size = table.source.name === "ProCvFile" ? 10 : 500;
  const db = clientRows(prisma, table.source.name);
  let after: unknown;
  for (;;) {
    const batch = await db.findMany({
      take: size, orderBy: { [table.key]: "asc" },
      ...(after === undefined ? {} : { cursor: { [table.key]: after }, skip: 1 }),
      // AcademyLearner also reads the scrypt hash for LegacyCredential; payload() and fingerprint() never copy it.
      select: { ...Object.fromEntries(table.columns.map((f) => [f.name, true])), ...(table.source.name === "AcademyLearner" && { passwordHash: true }) },
    });
    if (!batch.length) return;
    yield batch;
    after = batch[batch.length - 1][table.key];
  }
}

/** The throwaway `supabase start` stack (supabase/config.toml): its database is always called postgres. */
function localSupabaseStack(url: URL) {
  return ["127.0.0.1", "localhost"].includes(url.hostname) && url.port === "55479" && url.pathname === "/postgres";
}

export function requireLocalRehearsal() {
  if (!usingAppPostgres()) throw new RehearsalError("Set APP_DB=supabase for a local rehearsal");
  const [source, target] = [process.env.DATABASE_URL, process.env.SUPABASE_DB_URL].map((url) => new URL(url ?? ""));
  if (!/^\/soji_migration_source(?:_[a-z0-9]+)?$/.test(source.pathname) ||
      !(/^\/soji_migration_target(?:_[a-z0-9]+)?$/.test(target.pathname) || localSupabaseStack(target)) ||
      source.searchParams.has("socket") || target.searchParams.has("host")) {
    throw new RehearsalError("Use dedicated soji_migration_source and soji_migration_target databases");
  }
  requireLocalHttp(supabaseUrl());
}

type Identity = {
  id: string;
  email: string;
  email_confirmed_at: Date | null;
  raw_app_meta_data: { soji_migration_account_id?: string } | null;
  raw_user_meta_data: { locale?: string } | null;
};

function authIdentity(email: string) {
  return sdb().$queryRaw<Identity[]>`
    SELECT id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data
    FROM auth.users WHERE lower(email) = lower(${email}) AND deleted_at IS NULL
  `;
}

function matchesIdentity(learner: Row, identity: Identity | undefined, authId: unknown) {
  return !!identity && identity.id === authId && identity.raw_app_meta_data?.soji_migration_account_id === learner.id
    && identity.raw_user_meta_data?.locale === learner.locale
    && !!identity.email_confirmed_at === !!learner.emailVerifiedAt;
}

async function ensureIdentity(learner: Row, target: Row) {
  if (learner.deletedAt) {
    if (target.authUserId) throw new RehearsalError("Uma conta apagada tem login no Supabase");
    return false;
  }
  const email = String(learner.email);
  let found = await authIdentity(email);
  if (found.length === 0 && !target.authUserId) {
    await supabaseAdmin().auth.admin.createUser({
      email,
      email_confirm: !!learner.emailVerifiedAt,
      user_metadata: { name: learner.name, locale: learner.locale },
      app_metadata: { soji_migration_account_id: learner.id },
    });
    // The database establishes the binding even if a response was lost after Auth created the user.
    found = await authIdentity(email);
  }
  const identity = found.length === 1 ? found[0] : undefined;
  if (!identity || !matchesIdentity(learner, identity, target.authUserId ?? identity.id)) {
    throw new RehearsalError("Login do Supabase em falta ou ligado a outra conta");
  }
  if (target.authUserId) return false;
  const patched = await sdb().academyLearner.updateMany({
    where: { id: String(learner.id), authUserId: null, deletedAt: null },
    data: { authUserId: identity.id },
  });
  if (patched.count !== 1) throw new RehearsalError("A conta mudou enquanto se ligava o login");
  return true;
}

/**
 * Cutover option B: the scrypt hash goes to LegacyCredential (Supabase only, no client grants). The first login
 * after the cutover checks it and moves the password into Supabase Auth (adoptLegacyPassword). Idempotent.
 */
async function carryLegacyCredential(learner: Row) {
  const hash = learner.passwordHash;
  if (learner.deletedAt || typeof hash !== "string" || !hash) return false;
  const accountId = String(learner.id);
  const existing = await sdb().legacyCredential.findUnique({ where: { accountId } });
  if (existing) {
    if (existing.passwordHash !== hash) throw new RehearsalError("A password antiga não coincide com a já copiada");
    return false;
  }
  await sdb().legacyCredential.create({ data: { accountId, passwordHash: hash } });
  return true;
}

export type CopyTarget = "local" | "production";

/**
 * Local rehearsal databases always. Production only when the App already runs on the Supabase project
 * (APP_DB=supabase with APP_DB_PROD_ALLOWED=1), App maintenance is on (nobody writes while it copies) and the operator
 * typed PROD_COPY_CONFIRMATION. Job mirrors are left to the mirror sync in production.
 */
export async function requireCopyTarget(confirmation?: string, env: NodeJS.ProcessEnv = process.env): Promise<CopyTarget> {
  try {
    requireLocalRehearsal();
    return "local";
  } catch (local) {
    if (env.NODE_ENV !== "production") throw local;
  }
  if (env.APP_DB_PROD_ALLOWED !== "1" || !usingAppPostgres()) {
    throw new RehearsalError("A cópia em produção só funciona com a App no Supabase (APP_DB=supabase e APP_DB_PROD_ALLOWED=1)");
  }
  if (confirmation !== PROD_COPY_CONFIRMATION) throw new RehearsalError("Confirmação errada: escreve exatamente o texto pedido");
  if (!(await readMaintenance(0)).on) throw new RehearsalError("Liga primeiro a manutenção da App");
  return "production";
}

export async function rehearsalServices(target: CopyTarget = "local") {
  if (target === "local") requireLocalRehearsal();
  const { data, error } = await supabaseAdmin().storage.getBucket("cv-files");
  if (error || !data || data.public) throw new RehearsalError("O armazenamento privado de CVs (cv-files) não está disponível");
  await sdb().$queryRaw`SELECT 1 FROM auth.users LIMIT 1`;
}

async function targetRows(table: Table, batch: Row[]) {
  const keys = batch.map((row) => row[table.key]);
  const rows = await clientRows(sdb(), table.target.name).findMany({ where: { [table.key]: { in: keys } } });
  return new Map(rows.map((row) => [row[table.key], row]));
}

function cvRow(row: Row) {
  if (!(row.fileData instanceof Uint8Array) || row.fileData.length !== row.fileSize) {
    throw new RehearsalError("Um CV no MySQL tem tamanho diferente do registado");
  }
  return row.fileData;
}

export { verifyLegacyCredentials };

export async function migrateTables(report: (row: object) => void, target: CopyTarget = "local") {
  await rehearsalServices(target);
  for (const table of tablePlan({ mirrors: target === "local" })) {
    let inserted = 0;
    let identitiesLinked = 0;
    let credentials = 0;
    let seen = 0;
    for await (const batch of pages(table)) {
      const db = clientRows(sdb(), table.target.name);
      if (table.source.name === "ProCvFile") {
        for (const row of batch) {
          const accountId = String(row.accountId);
          const existing = await sdb().proCvFile.findUnique({ where: { accountId } });
          if (existing && (existing.id !== row.id || existing.fileName !== row.fileName || existing.fileType !== row.fileType ||
              existing.fileSize !== row.fileSize || existing.createdAt.getTime() !== (row.createdAt as Date).getTime() ||
              (existing.storagePath && existing.sha256 !== cvHash(cvRow(row))))) throw new RehearsalError("Um CV já copiado é diferente do que está no MySQL");
          if (!existing?.storagePath) {
            await putCv(accountId, cvRow(row), String(row.fileType), String(row.fileName), { id: String(row.id), createdAt: row.createdAt as Date });
            inserted++;
          }
        }
      } else {
        inserted += (await db.createMany({ data: batch.map((row) => payload(table, row)), skipDuplicates: true })).count;
        const current = await targetRows(table, batch);
        for (const row of batch) {
          const saved = current.get(row[table.key]);
          if (!saved || fingerprint(table, row) !== fingerprint(table, saved)) {
            throw new RehearsalError(`${table.target.name}: uma linha já copiada mudou no MySQL ou não foi gravada. Nada foi substituído.`);
          }
          if (table.source.name === "AcademyLearner" && await ensureIdentity(row, saved)) identitiesLinked++;
          if (table.source.name === "AcademyLearner" && await carryLegacyCredential(row)) credentials++;
        }
      }
      seen += batch.length;
    }
    report({ table: table.target.name, seen, inserted, identitiesLinked, ...(credentials && { legacyCredentials: credentials }) });
  }
}

export async function verifyTables(report: (row: object) => void, target: CopyTarget = "local") {
  await rehearsalServices(target);
  let totalIssues = 0;
  for (const table of tablePlan({ mirrors: target === "local" })) {
    const sourceHash = createHash("sha256");
    const targetHash = createHash("sha256");
    let seen = 0;
    let matched = 0;
    let invalid = 0;
    for await (const batch of pages(table)) {
      const current = await targetRows(table, batch);
      for (const source of batch) {
        seen++;
        const original = fingerprint(table, source);
        sourceHash.update(original + "\n");
        const target = current.get(source[table.key]);
        if (!target) continue;
        matched++;
        let valid = true;
        if (table.source.name === "ProCvFile") {
          const file = await getCv(String(source.accountId), String(source.id)).catch(() => null);
          valid = !!file && !!target.storagePath && target.fileData === null && file.fileData.length === source.fileSize;
          target.fileData = file?.fileData;
          try { cvRow(source); } catch { valid = false; }
        }
        if (table.source.name === "AcademyLearner") {
          const auth = await authIdentity(String(source.email));
          valid = source.deletedAt ? !target.authUserId && auth.length === 0
            : auth.length === 1 && matchesIdentity(source, auth[0], target.authUserId);
        }
        const copied = fingerprint(table, target);
        targetHash.update(copied + "\n");
        if (!valid || copied !== original) invalid++;
      }
    }
    const targetCount = await clientRows(sdb(), table.target.name).count();
    const missing = seen - matched;
    const extra = targetCount - matched;
    totalIssues += missing + extra + invalid;
    report({ table: table.target.name, source: seen, target: targetCount, missing, extra, invalid,
      checksumMatches: sourceHash.digest("hex") === targetHash.digest("hex") });
  }
  const [auth] = await sdb().$queryRaw<{ unbound: bigint }[]>`
    SELECT count(*) AS unbound FROM auth.users AS u
    LEFT JOIN "AcademyLearner" AS a ON a."authUserId" = u.id AND a."deletedAt" IS NULL
    WHERE u.deleted_at IS NULL AND a.id IS NULL
  `;
  const unbound = Number(auth.unbound);
  report({ service: "Auth", unbound });
  const credentialIssues = await verifyLegacyCredentials(report);
  return totalIssues + unbound + credentialIssues;
}

/** Every live MySQL hash is present and identical; nothing extra. Hashes are compared, never printed. */
async function verifyLegacyCredentials(report: (row: object) => void) {
  const source = await prisma.academyLearner.findMany({
    where: { deletedAt: null, passwordHash: { not: null } }, select: { id: true, passwordHash: true },
  });
  const target = new Map((await sdb().legacyCredential.findMany()).map((row) => [row.accountId, row.passwordHash]));
  // A row already adopted (first login done) is no longer expected in LegacyCredential.
  const adopted = new Set((await sdb().academyLearner.findMany({
    where: { id: { in: source.map((row) => row.id) }, authUserId: { not: null } }, select: { id: true },
  })).map((row) => row.id));
  let missing = 0;
  let mismatched = 0;
  for (const row of source) {
    const copied = target.get(row.id);
    if (copied === undefined) { if (!adopted.has(row.id) || !(await hasAuthPassword(row.id))) missing++; }
    else if (copied !== row.passwordHash) mismatched++;
    target.delete(row.id);
  }
  const extra = target.size;
  report({ table: "LegacyCredential", source: source.length, missing, mismatched, extra });
  return missing + mismatched + extra;
}

async function hasAuthPassword(accountId: string) {
  const [row] = await sdb().$queryRaw<{ ok: boolean }[]>`
    SELECT (u.encrypted_password IS NOT NULL AND u.encrypted_password <> '') AS ok
    FROM "AcademyLearner" a JOIN auth.users u ON u.id = a."authUserId" WHERE a.id = ${accountId}
  `;
  return !!row?.ok;
}

export async function runRehearsal(operation: "copy" | "verify") {
  const start = performance.now();
  let validated = false;
  try {
    requireLocalRehearsal();
    validated = true;
    const report = (row: object) => console.log(JSON.stringify(row));
    if (operation === "copy") await migrateTables(report);
    const differences = await verifyTables(report);
    console.log(JSON.stringify({ differences, durationMs: Math.round(performance.now() - start) }));
    if (differences) process.exitCode = 1;
  } catch (error) {
    // Driver and service errors may include personal fields or credentials.
    console.error(error instanceof RehearsalError ? error.message : "Local migration or verification failed");
    process.exitCode = 1;
  } finally {
    if (validated) await Promise.all([prisma.$disconnect(), sdb().$disconnect()]);
  }
}

export type CutoverReport = {
  target: CopyTarget; mode: "copy" | "verify"; copied: boolean; differences: number; durationMs: number; at: string;
  rows: object[]; error?: string;
};

/**
 * The admin "Passagem para o Supabase" step: optionally copy, then always verify. Reports only table names and counts
 * (never personal data). Errors other than the guard's own messages are reported generically, because driver errors can
 * carry personal fields or credentials.
 */
export async function cutoverCopy(opts: { copy: boolean; confirmation?: string }): Promise<CutoverReport> {
  const start = performance.now();
  const rows: object[] = [];
  const report = (row: object) => { rows.push(row); };
  let target: CopyTarget = "local";
  const done = (extra: Partial<CutoverReport>) => ({
    target, mode: opts.copy ? "copy" as const : "verify" as const, copied: false, differences: 0, rows, at: new Date().toISOString(), durationMs: Math.round(performance.now() - start), ...extra,
  });
  try {
    target = await requireCopyTarget(opts.confirmation);
    if (target === "production") {
      // Job mirrors first: App applications point at them. The mirror sync is the same code as its cron.
      const { syncJobsMirror } = await import("@/lib/jobs-mirror");
      report({ step: "jobs mirror", ...(await syncJobsMirror()) });
    }
    if (opts.copy) await migrateTables(report, target);
    const differences = await verifyTables(report, target);
    return done({ copied: opts.copy, differences });
  } catch (error) {
    if (!(error instanceof RehearsalError)) console.error("[cutover] copy or verification failed");
    return done({ copied: false, differences: -1, error: error instanceof RehearsalError ? error.message : "A cópia ou a verificação falhou. Nada foi apagado; corrige e repete." });
  }
}
