import { wdb } from "./db";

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
];

/**
 * Columns and indexes added after the tables existed (only ever appended; each step checks information_schema first, so a
 * re-run is a no-op). MySQL 8 and MariaDB both accept these statements (no CAST AS JSON, no IF NOT EXISTS needed).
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
  return { applied, skipped };
}
