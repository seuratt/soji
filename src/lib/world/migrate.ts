import { wdb } from "./db";
import { worldOnVps } from "./store";

/**
 * Tables of the Worldwide Jobs database (prisma/world/schema.prisma), created when missing. Same rule as src/lib/migrate.ts:
 * steps are only ever added, never changed. Generated with `prisma migrate diff --from-empty --to-schema-datamodel prisma/world/schema.prisma`.
 */
const TABLES: { name: string; sql: string }[] = [
  { name: "WorldJob", sql: `CREATE TABLE \`WorldJob\` (
    \`id\` VARCHAR(191) NOT NULL,
    \`externalId\` VARCHAR(191) NOT NULL,
    \`source\` VARCHAR(16) NOT NULL,
    \`board\` VARCHAR(120) NOT NULL,
    \`slug\` VARCHAR(191) NOT NULL,
    \`company\` VARCHAR(160) NOT NULL,
    \`title\` VARCHAR(300) NOT NULL,
    \`url\` VARCHAR(1000) NOT NULL,
    \`applyUrl\` VARCHAR(1000) NULL,
    \`location\` VARCHAR(300) NOT NULL,
    \`countries\` JSON NOT NULL,
    \`country\` VARCHAR(2) NOT NULL DEFAULT '',
    \`regions\` VARCHAR(40) NOT NULL DEFAULT '',
    \`workMode\` VARCHAR(8) NOT NULL,
    \`area\` VARCHAR(16) NOT NULL DEFAULT 'other',
    \`summary\` VARCHAR(220) NOT NULL DEFAULT '',
    \`descZ\` MEDIUMBLOB NULL,
    \`words\` INTEGER NOT NULL DEFAULT 0,
    \`salary\` VARCHAR(160) NULL,
    \`variants\` JSON NULL,
    \`techSlug\` VARCHAR(191) NULL,
    \`dedupKey\` VARCHAR(40) NOT NULL,
    \`postedAt\` DATETIME(3) NULL,
    \`firstSeenAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    \`lastSeenAt\` DATETIME(3) NOT NULL,
    \`missCount\` INTEGER NOT NULL DEFAULT 0,
    \`closedAt\` DATETIME(3) NULL,

    UNIQUE INDEX \`WorldJob_externalId_key\`(\`externalId\`),
    UNIQUE INDEX \`WorldJob_slug_key\`(\`slug\`),
    INDEX \`WorldJob_closedAt_postedAt_idx\`(\`closedAt\`, \`postedAt\`),
    INDEX \`WorldJob_closedAt_workMode_idx\`(\`closedAt\`, \`workMode\`),
    INDEX \`WorldJob_closedAt_country_idx\`(\`closedAt\`, \`country\`),
    INDEX \`WorldJob_board_idx\`(\`board\`),
    INDEX \`WorldJob_dedupKey_idx\`(\`dedupKey\`),
    INDEX \`WorldJob_area_idx\`(\`area\`),
    PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci` },
  { name: "WorldCrawlState", sql: `CREATE TABLE \`WorldCrawlState\` (
    \`source\` VARCHAR(32) NOT NULL,
    \`cursor\` INTEGER NOT NULL DEFAULT 0,
    \`passes\` INTEGER NOT NULL DEFAULT 0,
    \`lastPassAt\` DATETIME(3) NULL,
    \`lastRunAt\` DATETIME(3) NULL,

    PRIMARY KEY (\`source\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci` },
  { name: "WorldWorkdayPosting", sql: `CREATE TABLE \`WorldWorkdayPosting\` (
    \`id\` VARCHAR(191) NOT NULL,
    \`key\` VARCHAR(40) NOT NULL,
    \`site\` VARCHAR(120) NOT NULL,
    \`path\` VARCHAR(600) NOT NULL,
    \`title\` VARCHAR(300) NOT NULL,
    \`state\` VARCHAR(10) NOT NULL DEFAULT 'pending',
    \`externalId\` VARCHAR(191) NULL,
    \`firstSeenAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    \`lastSeenAt\` DATETIME(3) NOT NULL,
    \`missCount\` INTEGER NOT NULL DEFAULT 0,
    \`checkAt\` DATETIME(3) NULL,

    UNIQUE INDEX \`WorldWorkdayPosting_key_key\`(\`key\`),
    INDEX \`WorldWorkdayPosting_state_idx\`(\`state\`),
    INDEX \`WorldWorkdayPosting_site_idx\`(\`site\`),
    INDEX \`WorldWorkdayPosting_checkAt_idx\`(\`checkAt\`),
    INDEX \`WorldWorkdayPosting_externalId_idx\`(\`externalId\`),
    PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci` },
  // APP-553 B1 · posting lists of the App filters (app-facets.ts).
  { name: "WorldAppFacet", sql: `CREATE TABLE \`WorldAppFacet\` (
    \`k\` VARCHAR(96) NOT NULL,
    \`country\` VARCHAR(2) NOT NULL,
    \`workMode\` VARCHAR(8) NOT NULL,
    \`postedAt\` DATETIME(3) NULL,
    \`firstSeenAt\` DATETIME(3) NOT NULL,
    \`jobId\` VARCHAR(191) NOT NULL,

    INDEX \`WorldAppFacet_k_country_workMode_postedAt_firstSeenAt_jobId_idx\`(\`k\`, \`country\`, \`workMode\`, \`postedAt\`, \`firstSeenAt\`, \`jobId\`),
    INDEX \`WorldAppFacet_jobId_idx\`(\`jobId\`),
    PRIMARY KEY (\`k\`, \`jobId\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci` },
  // APP-553 · official registers of visa-sponsoring companies (scripts/visa-sponsors/import.ts).
  { name: "CompanyVisaSponsor", sql: `CREATE TABLE \`CompanyVisaSponsor\` (
    \`id\` VARCHAR(191) NOT NULL,
    \`register\` VARCHAR(16) NOT NULL,
    \`country\` VARCHAR(2) NOT NULL,
    \`nameNorm\` VARCHAR(191) NOT NULL,
    \`name\` VARCHAR(300) NOT NULL,
    \`city\` VARCHAR(120) NULL,
    \`period\` VARCHAR(12) NOT NULL,
    \`count\` INTEGER NULL,
    \`loadedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX \`CompanyVisaSponsor_register_nameNorm_period_key\`(\`register\`, \`nameNorm\`, \`period\`),
    INDEX \`CompanyVisaSponsor_nameNorm_country_idx\`(\`nameNorm\`, \`country\`),
    PRIMARY KEY (\`id\`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci` },
];

/**
 * Columns and indexes added to existing tables after launch, each guarded by information_schema so a step runs once. Same rule:
 * add steps, never change one.
 */
const COLUMNS: { table: string; column: string; sql: string }[] = [
  // SEO-21: visa sponsorship signal read from the description (src/lib/world/visa.ts): "yes" | "no" | NULL when it does not say.
  { table: "WorldJob", column: "visa", sql: "ALTER TABLE `WorldJob` ADD COLUMN `visa` VARCHAR(4) NULL" },
  // SEO-23: pay and office days read from the description (salary.ts, office-days.ts).
  { table: "WorldJob", column: "salaryMin", sql: "ALTER TABLE `WorldJob` ADD COLUMN `salaryMin` DOUBLE NULL" },
  { table: "WorldJob", column: "salaryMax", sql: "ALTER TABLE `WorldJob` ADD COLUMN `salaryMax` DOUBLE NULL" },
  { table: "WorldJob", column: "salaryCurrency", sql: "ALTER TABLE `WorldJob` ADD COLUMN `salaryCurrency` VARCHAR(3) NULL" },
  { table: "WorldJob", column: "salaryPeriod", sql: "ALTER TABLE `WorldJob` ADD COLUMN `salaryPeriod` VARCHAR(5) NULL" },
  { table: "WorldJob", column: "officeDays", sql: "ALTER TABLE `WorldJob` ADD COLUMN `officeDays` TINYINT NULL" },
  { table: "WorldJob", column: "signalsV", sql: "ALTER TABLE `WorldJob` ADD COLUMN `signalsV` TINYINT NULL" },
  // Lead decision 2026-11-29: keep both ends of "2–3 days" (officeDays stays the upper end, which the filter uses).
  { table: "WorldJob", column: "officeDaysMin", sql: "ALTER TABLE `WorldJob` ADD COLUMN `officeDaysMin` TINYINT NULL" },
  // Workable (workable.ts) pages by token: the next page of a running lane.
  { table: "WorldCrawlState", column: "token", sql: "ALTER TABLE `WorldCrawlState` ADD COLUMN `token` VARCHAR(512) NULL" },
  { table: "WorldCrawlState", column: "pausedUntil", sql: "ALTER TABLE `WorldCrawlState` ADD COLUMN `pausedUntil` DATETIME(3) NULL" },
  { table: "WorldCrawlState", column: "data", sql: "ALTER TABLE `WorldCrawlState` ADD COLUMN `data` MEDIUMTEXT NULL" },
];
/** `vps`: only on the dedicated VPS (WORLD_DB_LIMIT_GB set), never built on the shared-hosting database. */
const INDEXES: { table: string; name: string; sql: string; vps?: boolean }[] = [
  { table: "WorldJob", name: "WorldJob_closedAt_visa_country_idx", sql: "CREATE INDEX `WorldJob_closedAt_visa_country_idx` ON `WorldJob`(`closedAt`, `visa`, `country`)" },
  { table: "WorldJob", name: "WorldJob_signalsV_idx", sql: "CREATE INDEX `WorldJob_signalsV_idx` ON `WorldJob`(`signalsV`)" },
  // VPS scale (7M+ roles): filtered lists sorted by date, and word search on title / company (queries.ts).
  { table: "WorldJob", name: "WorldJob_closedAt_postedAt_firstSeenAt_idx", sql: "CREATE INDEX `WorldJob_closedAt_postedAt_firstSeenAt_idx` ON `WorldJob`(`closedAt`, `postedAt`, `firstSeenAt`)" , vps: true },
  { table: "WorldJob", name: "WorldJob_closedAt_country_postedAt_firstSeenAt_idx", sql: "CREATE INDEX `WorldJob_closedAt_country_postedAt_firstSeenAt_idx` ON `WorldJob`(`closedAt`, `country`, `postedAt`, `firstSeenAt`)" , vps: true },
  { table: "WorldJob", name: "WorldJob_closedAt_workMode_postedAt_firstSeenAt_idx", sql: "CREATE INDEX `WorldJob_closedAt_workMode_postedAt_firstSeenAt_idx` ON `WorldJob`(`closedAt`, `workMode`, `postedAt`, `firstSeenAt`)" , vps: true },
  { table: "WorldJob", name: "WorldJob_closedAt_area_postedAt_firstSeenAt_idx", sql: "CREATE INDEX `WorldJob_closedAt_area_postedAt_firstSeenAt_idx` ON `WorldJob`(`closedAt`, `area`, `postedAt`, `firstSeenAt`)" , vps: true },
  { table: "WorldJob", name: "WorldJob_title_company_idx", sql: "CREATE FULLTEXT INDEX `WorldJob_title_company_idx` ON `WorldJob`(`title`, `company`)" , vps: true },
  { table: "WorldJob", name: "WorldJob_location_idx", sql: "CREATE FULLTEXT INDEX `WorldJob_location_idx` ON `WorldJob`(`location`)" , vps: true },
];

/**
 * APP-549 · the App's steps (facts column and candidate index), kept as their own list (name + information_schema check).
 * Run after COLUMNS and before INDEXES.
 */
export const WORLD_STEPS: { name: string; check: { kind: "column" | "index"; table: string; name: string }; sql: string }[] = [
  // APP-549 · structured facts for the App's matching (same JSON shape as Job.facts / TechJob.facts, APP-547).
  { name: "WorldJob.facts", check: { kind: "column", table: "WorldJob", name: "facts" }, sql: "ALTER TABLE `WorldJob` ADD COLUMN `facts` JSON NULL" },
  // APP-549 · the App's candidate query (open, not mirrored, by country and work mode, newest first).
  {
    name: "WorldJob_app_candidates_idx",
    check: { kind: "index", table: "WorldJob", name: "WorldJob_closedAt_techSlug_country_workMode_postedAt_idx" },
    sql: "CREATE INDEX `WorldJob_closedAt_techSlug_country_workMode_postedAt_idx` ON `WorldJob`(`closedAt`, `techSlug`, `country`, `workMode`, `postedAt`)",
  },
  // APP-553 · the App's filter facets (app-facets.ts). Nullable columns at the end: an instant ALTER on MySQL 8.
  ...(["appKinds VARCHAR(48)", "appAreas VARCHAR(191)", "appSectors VARCHAR(120)", "appLevel VARCHAR(10)", "appCity VARCHAR(80)", "appV TINYINT"] as const).map((d) => {
    const col = d.split(" ")[0];
    return { name: `WorldJob.${col}`, check: { kind: "column" as const, table: "WorldJob", name: col }, sql: `ALTER TABLE \`WorldJob\` ADD COLUMN \`${col}\` ${d.slice(col.length + 1)} NULL` };
  }),
  { name: "WorldJob_appV_idx", check: { kind: "index", table: "WorldJob", name: "WorldJob_appV_idx" }, sql: "CREATE INDEX `WorldJob_appV_idx` ON `WorldJob`(`appV`)" },
  // APP-553 B2 · register sponsor of the role's own country.
  { name: "WorldJob.appReg", check: { kind: "column", table: "WorldJob", name: "appReg" }, sql: "ALTER TABLE `WorldJob` ADD COLUMN `appReg` TINYINT NULL" },
  // APP-553 I9 · register rows of today's file (UK / NL revocations).
  { name: "CompanyVisaSponsor.active", check: { kind: "column", table: "CompanyVisaSponsor", name: "active" }, sql: "ALTER TABLE `CompanyVisaSponsor` ADD COLUMN `active` BOOLEAN NOT NULL DEFAULT true" },
  { name: "CompanyVisaSponsor_country_active_idx", check: { kind: "index", table: "CompanyVisaSponsor", name: "CompanyVisaSponsor_country_active_idx" }, sql: "CREATE INDEX `CompanyVisaSponsor_country_active_idx` ON `CompanyVisaSponsor`(`country`, `active`)" },
  // 2026-12-22 · a site's newest pending postings (workday.ts pendingLanes). On the VPS: created there first with the load user
  // (the site user stops at 2 s), so a deploy finds it in place.
  { name: "WorldWorkdayPosting_site_state_idx", check: { kind: "index", table: "WorldWorkdayPosting", name: "WorldWorkdayPosting_site_state_firstSeenAt_idx" }, sql: "CREATE INDEX `WorldWorkdayPosting_site_state_firstSeenAt_idx` ON `WorldWorkdayPosting`(`site`, `state`, `firstSeenAt`)" },
];

export async function runWorldMigrations(): Promise<{ applied: string[]; skipped: string[] }> {
  const db = wdb();
  const applied: string[] = [];
  const skipped: string[] = [];
  for (const t of TABLES) {
    const rows = await db.$queryRawUnsafe<{ c: bigint }[]>("SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?", t.name);
    if (Number(rows[0]?.c ?? 0) > 0) { skipped.push(`world.${t.name}`); continue; }
    await db.$executeRawUnsafe(t.sql);
    applied.push(`world.${t.name}`);
  }
  for (const c of COLUMNS) {
    const rows = await db.$queryRawUnsafe<{ c: bigint }[]>("SELECT COUNT(*) AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?", c.table, c.column);
    if (Number(rows[0]?.c ?? 0) > 0) { skipped.push(`world.${c.table}.${c.column}`); continue; }
    await db.$executeRawUnsafe(c.sql);
    applied.push(`world.${c.table}.${c.column}`);
  }
  for (const s of WORLD_STEPS) {
    const q =
      s.check.kind === "column"
        ? "SELECT COUNT(*) AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?"
        : "SELECT COUNT(*) AS c FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?";
    const rows = await db.$queryRawUnsafe<{ c: bigint }[]>(q, s.check.table, s.check.name);
    if (Number(rows[0]?.c ?? 0) > 0) { skipped.push(`world.${s.name}`); continue; }
    await db.$executeRawUnsafe(s.sql);
    applied.push(`world.${s.name}`);
  }
  for (const i of INDEXES) {
    if (i.vps && !worldOnVps()) { skipped.push(`world.${i.name} (VPS only)`); continue; }
    const rows = await db.$queryRawUnsafe<{ c: bigint }[]>("SELECT COUNT(*) AS c FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?", i.table, i.name);
    if (Number(rows[0]?.c ?? 0) > 0) { skipped.push(`world.${i.name}`); continue; }
    await db.$executeRawUnsafe(i.sql);
    applied.push(`world.${i.name}`);
  }
  // QA FINAL_2 F-1: rows saved with old ISO codes (FX for France…) get the current ones; idempotent (see country-backfill.ts).
  // On the VPS store this LIKE scan reads millions of rows on every start of every site process and held the pool (2026-12-01):
  // there it runs from scripts/world-snapshots.ts instead.
  if (worldOnVps()) { skipped.push("world.WorldJob country codes (VPS: snapshot script)"); return { applied, skipped }; }
  const { backfillCountryCodes } = await import("@/lib/country-backfill");
  const n = await backfillCountryCodes(db, "WorldJob", async (ids) => (await import("./app-facets")).afterWorldWrite(ids));
  (n ? applied : skipped).push(`world.WorldJob country codes${n ? ` (${n} rows)` : ""}`);
  return { applied, skipped };
}
