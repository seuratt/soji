import { prisma } from "@/lib/prisma";
import { ACADEMY_TABLES } from "@/lib/academy/migration-sql";
import { APP_STEPS, stepName } from "@/lib/app/migration-sql";
import { APP_ADMIN_CAPABILITIES, bootstrapAdminEmails } from "@/lib/admin/app-capabilities";
import { worldEnabled } from "@/lib/world/db";
import { runWorldMigrations } from "@/lib/world/migrate";

export type MigrationResult = { ok: boolean; applied: string[]; skipped: string[]; error?: string };

/**
 * Idempotent, additive schema updates for the production database (the host deploy does not run `prisma migrate deploy`).
 * Each step checks information_schema first, so running it twice is safe. Keep in sync with prisma/migrations/*; steps are only
 * ever added, never changed. Called by the secret-protected route /api/cron/migrate and once on server start (src/instrumentation.ts).
 */
async function columnExists(table: string, column: string) {
  const rows = await prisma.$queryRawUnsafe<{ c: bigint }[]>(
    "SELECT COUNT(*) AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?",
    table,
    column,
  );
  return Number(rows[0]?.c ?? 0) > 0;
}

async function tableExists(table: string) {
  const rows = await prisma.$queryRawUnsafe<{ c: bigint }[]>(
    "SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
    table,
  );
  return Number(rows[0]?.c ?? 0) > 0;
}

async function indexExists(table: string, index: string) {
  const rows = await prisma.$queryRawUnsafe<{ c: bigint }[]>(
    "SELECT COUNT(*) AS c FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?",
    table,
    index,
  );
  return Number(rows[0]?.c ?? 0) > 0;
}

export async function runMigrations(): Promise<MigrationResult> {
  const applied: string[] = [];
  const skipped: string[] = [];
  const step = async (name: string, done: () => Promise<boolean>, sql: string) => {
    if (await done()) {
      skipped.push(name);
      return;
    }
    await prisma.$executeRawUnsafe(sql);
    applied.push(name);
  };

  try {
    await step(
      "NewsletterSubscriber.signupSource",
      () => columnExists("NewsletterSubscriber", "signupSource"),
      "ALTER TABLE `NewsletterSubscriber` ADD COLUMN `signupSource` VARCHAR(191) NULL",
    );
    await step(
      "PageHit",
      () => tableExists("PageHit"),
      "CREATE TABLE `PageHit` (`id` VARCHAR(191) NOT NULL, `day` DATE NOT NULL, `path` VARCHAR(191) NOT NULL, `locale` VARCHAR(8) NOT NULL, `source` VARCHAR(16) NOT NULL, `country` VARCHAR(8) NOT NULL, `count` INTEGER NOT NULL DEFAULT 0, UNIQUE INDEX `PageHit_day_path_locale_source_country_key`(`day`, `path`, `locale`, `source`, `country`), PRIMARY KEY (`id`)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    await step(
      "NewsletterSubscriber.welcomeSentAt",
      () => columnExists("NewsletterSubscriber", "welcomeSentAt"),
      "ALTER TABLE `NewsletterSubscriber` ADD COLUMN `welcomeSentAt` DATETIME(3) NULL",
    );
    await step(
      "NewsletterSubscriber.day3SentAt",
      () => columnExists("NewsletterSubscriber", "day3SentAt"),
      "ALTER TABLE `NewsletterSubscriber` ADD COLUMN `day3SentAt` DATETIME(3) NULL",
    );
    // People who subscribed before the lifecycle emails existed must not get a "welcome" now: mark them as already handled, once.
    const marker = "migration:lifecycle-backfill";
    const done = await prisma.appSetting.findUnique({ where: { key: marker } });
    if (done) skipped.push("lifecycle backfill");
    else {
      await prisma.$executeRawUnsafe("UPDATE `NewsletterSubscriber` SET `welcomeSentAt` = `createdAt`, `day3SentAt` = `createdAt` WHERE `welcomeSentAt` IS NULL");
      await prisma.appSetting.create({ data: { key: marker, value: new Date().toISOString() } });
      applied.push("lifecycle backfill");
    }
    await step(
      "ApplyFeedback",
      () => tableExists("ApplyFeedback"),
      "CREATE TABLE `ApplyFeedback` (`id` VARCHAR(191) NOT NULL, `jobSlug` VARCHAR(191) NOT NULL, `answer` VARCHAR(16) NOT NULL, `locale` VARCHAR(8) NOT NULL, `day` DATE NOT NULL, `count` INTEGER NOT NULL DEFAULT 0, UNIQUE INDEX `ApplyFeedback_jobSlug_answer_locale_day_key`(`jobSlug`, `answer`, `locale`, `day`), PRIMARY KEY (`id`)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    await step(
      "SavedJob",
      () => tableExists("SavedJob"),
      "CREATE TABLE `SavedJob` (`id` VARCHAR(191) NOT NULL, `subscriberId` VARCHAR(191) NOT NULL, `jobSlug` VARCHAR(191) NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX `SavedJob_subscriberId_jobSlug_key`(`subscriberId`, `jobSlug`), INDEX `SavedJob_subscriberId_idx`(`subscriberId`), PRIMARY KEY (`id`)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    await step("Job.meta", () => columnExists("Job", "meta"), "ALTER TABLE `Job` ADD COLUMN `meta` JSON NULL");
    // APP-547 · structured job facts for matching (prisma/migrations/20261128120000_job_facts).
    await step("Job.facts", () => columnExists("Job", "facts"), "ALTER TABLE `Job` ADD COLUMN `facts` JSON NULL");
    await step(
      "CvReview",
      () => tableExists("CvReview"),
      "CREATE TABLE `CvReview` ( `id` VARCHAR(191) NOT NULL, `token` VARCHAR(191) NOT NULL, `verifyToken` VARCHAR(191) NULL, `email` VARCHAR(191) NOT NULL, `locale` VARCHAR(8) NOT NULL DEFAULT 'en', `reportLocale` VARCHAR(8) NOT NULL DEFAULT 'en', `country` VARCHAR(2) NOT NULL, `priceTier` VARCHAR(8) NOT NULL, `targetField` VARCHAR(40) NOT NULL, `targetRoleOrPlatform` VARCHAR(120) NULL, `detectedCvLanguage` VARCHAR(8) NULL, `src` VARCHAR(80) NULL, `status` VARCHAR(24) NOT NULL, `priority` INTEGER NOT NULL DEFAULT 0, `fileName` VARCHAR(191) NULL, `fileType` VARCHAR(191) NULL, `fileSize` INTEGER NULL, `fileHash` VARCHAR(64) NULL, `fileData` LONGBLOB NULL, `extractedText` MEDIUMTEXT NULL, `extractMeta` JSON NULL, `originalUrls` JSON NULL, `ruleResult` JSON NULL, `score` INTEGER NULL, `aiResult` JSON NULL, `aiApprovedAt` DATETIME(3) NULL, `injectionSuspected` BOOLEAN NOT NULL DEFAULT false, `attempts` INTEGER NOT NULL DEFAULT 0, `leaseExpiresAt` DATETIME(3) NULL, `helpful` BOOLEAN NULL, `consentAnalysisAt` DATETIME(3) NULL, `consentAnalysisVer` VARCHAR(16) NULL, `consentNewsletterAt` DATETIME(3) NULL, `digitalConsentAt` DATETIME(3) NULL, `stripeSessionId` VARCHAR(191) NULL, `stripePaymentIntent` VARCHAR(191) NULL, `amountCents` INTEGER NULL, `currency` VARCHAR(3) NULL, `paidAt` DATETIME(3) NULL, `refundedAt` DATETIME(3) NULL, `ipHash` VARCHAR(64) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `verifiedAt` DATETIME(3) NULL, `freeViewedAt` DATETIME(3) NULL, `checkoutStartedAt` DATETIME(3) NULL, `deliveredAt` DATETIME(3) NULL, `purgeAfter` DATETIME(3) NOT NULL, `purgedAt` DATETIME(3) NULL, UNIQUE INDEX `CvReview_token_key`(`token`), UNIQUE INDEX `CvReview_verifyToken_key`(`verifyToken`), UNIQUE INDEX `CvReview_stripeSessionId_key`(`stripeSessionId`), INDEX `CvReview_email_idx`(`email`), INDEX `CvReview_status_priority_createdAt_idx`(`status`, `priority`, `createdAt`), INDEX `CvReview_ipHash_createdAt_idx`(`ipHash`, `createdAt`), INDEX `CvReview_purgeAfter_idx`(`purgeAfter`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    await step(
      "CvEvent",
      () => tableExists("CvEvent"),
      "CREATE TABLE `CvEvent` ( `id` VARCHAR(191) NOT NULL, `cvId` VARCHAR(191) NOT NULL, `from` VARCHAR(24) NULL, `to` VARCHAR(24) NOT NULL, `note` VARCHAR(200) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), INDEX `CvEvent_cvId_idx`(`cvId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    await step(
      "CvPack",
      () => tableExists("CvPack"),
      "CREATE TABLE `CvPack` ( `id` VARCHAR(191) NOT NULL, `cvId` VARCHAR(191) NOT NULL, `token` VARCHAR(191) NOT NULL, `status` VARCHAR(16) NOT NULL, `jobs` JSON NULL, `sources` JSON NULL, `summary` JSON NULL, `verifiedAt` DATETIME(3) NULL, `deliveredAt` DATETIME(3) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL, UNIQUE INDEX `CvPack_cvId_key`(`cvId`), UNIQUE INDEX `CvPack_token_key`(`token`), INDEX `CvPack_status_idx`(`status`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    await step(
      "CvReview.targetPlatform",
      () => columnExists("CvReview", "targetPlatform"),
      "ALTER TABLE `CvReview` ADD COLUMN `targetPlatform` VARCHAR(24) NULL",
    );
    await step(
      "CvReview.targetJobSlug",
      () => columnExists("CvReview", "targetJobSlug"),
      "ALTER TABLE `CvReview` ADD COLUMN `targetJobSlug` VARCHAR(191) NULL",
    );
    await step(
      "CvReview.platformExperience",
      () => columnExists("CvReview", "platformExperience"),
      "ALTER TABLE `CvReview` ADD COLUMN `platformExperience` VARCHAR(8) NULL",
    );
    await step(
      "CvReview.goal",
      () => columnExists("CvReview", "goal"),
      "ALTER TABLE `CvReview` ADD COLUMN `goal` VARCHAR(24) NULL",
    );
    await step(
      "CvReview.firstName",
      () => columnExists("CvReview", "firstName"),
      "ALTER TABLE `CvReview` ADD COLUMN `firstName` VARCHAR(40) NULL",
    );
    await step(
      "CvReview.countrySource",
      () => columnExists("CvReview", "countrySource"),
      "ALTER TABLE `CvReview` ADD COLUMN `countrySource` VARCHAR(8) NULL",
    );
    await step(
      "CvReview.offerViewedAt",
      () => columnExists("CvReview", "offerViewedAt"),
      "ALTER TABLE `CvReview` ADD COLUMN `offerViewedAt` DATETIME(3) NULL",
    );
    await step(
      "CvReview.offerClickedAt",
      () => columnExists("CvReview", "offerClickedAt"),
      "ALTER TABLE `CvReview` ADD COLUMN `offerClickedAt` DATETIME(3) NULL",
    );
    await step("CvReview.fills", () => columnExists("CvReview", "fills"), "ALTER TABLE `CvReview` ADD COLUMN `fills` JSON NULL");
    await step("CvReview.regenCount", () => columnExists("CvReview", "regenCount"), "ALTER TABLE `CvReview` ADD COLUMN `regenCount` INTEGER NOT NULL DEFAULT 0");
    await step("CvReview.refundRequestedAt", () => columnExists("CvReview", "refundRequestedAt"), "ALTER TABLE `CvReview` ADD COLUMN `refundRequestedAt` DATETIME(3) NULL");
    await step("CvReview.failReason", () => columnExists("CvReview", "failReason"), "ALTER TABLE `CvReview` ADD COLUMN `failReason` VARCHAR(200) NULL");
    await step("CvReview.recheckScore", () => columnExists("CvReview", "recheckScore"), "ALTER TABLE `CvReview` ADD COLUMN `recheckScore` INTEGER NULL");
    await step("CvReview.emailConfirmedAt", () => columnExists("CvReview", "emailConfirmedAt"), "ALTER TABLE `CvReview` ADD COLUMN `emailConfirmedAt` DATETIME(3) NULL");
    await step("CvReview.wizard", () => columnExists("CvReview", "wizard"), "ALTER TABLE `CvReview` ADD COLUMN `wizard` JSON NULL");
    await step("CvReview.prefs", () => columnExists("CvReview", "prefs"), "ALTER TABLE `CvReview` ADD COLUMN `prefs` JSON NULL");
    await step("CvReview.matchCount", () => columnExists("CvReview", "matchCount"), "ALTER TABLE `CvReview` ADD COLUMN `matchCount` INTEGER NULL");
    await step("CvReview.matchedJobIds", () => columnExists("CvReview", "matchedJobIds"), "ALTER TABLE `CvReview` ADD COLUMN `matchedJobIds` JSON NULL");
    await step("CvReview.tier", () => columnExists("CvReview", "tier"), "ALTER TABLE `CvReview` ADD COLUMN `tier` INTEGER NULL");
    await step(
      "StripeEvent",
      () => tableExists("StripeEvent"),
      "CREATE TABLE `StripeEvent` ( `id` VARCHAR(191) NOT NULL, `type` VARCHAR(191) NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    // SEO-01: conversions per landing-page type (aggregate daily counts, no person).
    await step(
      "LandingConversion",
      () => tableExists("LandingConversion"),
      "CREATE TABLE `LandingConversion` (`id` VARCHAR(191) NOT NULL, `day` DATE NOT NULL, `landingType` VARCHAR(16) NOT NULL, `source` VARCHAR(8) NOT NULL, `event` VARCHAR(16) NOT NULL, `count` INTEGER NOT NULL DEFAULT 0, UNIQUE INDEX `LandingConversion_day_landingType_source_event_key`(`day`, `landingType`, `source`, `event`), PRIMARY KEY (`id`)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    // SEO-31: monthly pay report snapshots (one row per month).
    await step(
      "PayReport",
      () => tableExists("PayReport"),
      "CREATE TABLE `PayReport` (`month` VARCHAR(7) NOT NULL, `data` JSON NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (`month`)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    // /data-partners leads (prisma/migrations/20261217160000_data_partner_leads). B2B, never joined with subscribers or App accounts.
    await step(
      "DataPartnerLead",
      () => tableExists("DataPartnerLead"),
      "CREATE TABLE `DataPartnerLead` ( `id` VARCHAR(191) NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL, `locale` VARCHAR(8) NOT NULL, `program` VARCHAR(16) NOT NULL, `name` VARCHAR(120) NOT NULL, `email` VARCHAR(191) NOT NULL, `company` VARCHAR(160) NOT NULL, `role` VARCHAR(120) NOT NULL, `country` VARCHAR(2) NULL, `companyStatus` VARCHAR(16) NULL, `peakHeadcount` VARCHAR(16) NULL, `tools` VARCHAR(64) NULL, `eligibility` VARCHAR(16) NOT NULL DEFAULT 'unknown', `authorityAt` DATETIME(3) NOT NULL, `privacyAt` DATETIME(3) NOT NULL, `updatesOptInAt` DATETIME(3) NULL, `src` VARCHAR(191) NULL, `status` VARCHAR(16) NOT NULL DEFAULT 'new', `statusChangedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `notes` TEXT NULL, `followUpAt` DATETIME(3) NULL, `followUpsDone` INTEGER NOT NULL DEFAULT 0, `linkSentAt` DATETIME(3) NULL, INDEX `DataPartnerLead_createdAt_idx`(`createdAt`), INDEX `DataPartnerLead_status_idx`(`status`), INDEX `DataPartnerLead_email_idx`(`email`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    // Data Partners (2026-12-17 SEO audit): the ?src= slug of outreach links, next to the UTMs.
    await step(
      "DataPartnerLead.ref",
      () => columnExists("DataPartnerLead", "ref"),
      "ALTER TABLE `DataPartnerLead` ADD COLUMN `ref` VARCHAR(80) NULL, ADD INDEX `DataPartnerLead_ref_idx`(`ref`)",
    );
    // QA FINAL_2 F-1: Tech & Startups rows saved with old ISO codes (FX for France, SU, YU…) get the current ones. Idempotent:
    // once no row has an old code this is one scan that changes nothing.
    if (await tableExists("TechJob")) {
      const { backfillCountryCodes } = await import("@/lib/country-backfill");
      const n = await backfillCountryCodes(prisma, "TechJob");
      (n ? applied : skipped).push(`TechJob country codes${n ? ` (${n} rows)` : ""}`);
    }
    // SOJI Academy: whole tables, each created together with its foreign keys.
    for (const t of ACADEMY_TABLES) {
      if (await tableExists(t.table)) {
        skipped.push(t.table);
        continue;
      }
      await prisma.$executeRawUnsafe(t.create);
      for (const fk of t.foreignKeys) await prisma.$executeRawUnsafe(fk);
      applied.push(t.table);
    }
    // SOJI App (spec §7): after the Academy tables, because the account is AcademyLearner.
    for (const s of APP_STEPS) {
      const done =
        s.kind === "column" ? () => columnExists(s.table, s.column) : s.kind === "index" ? () => indexExists(s.table, s.index) : () => tableExists(s.table);
      if (s.kind === "table") {
        if (await done()) {
          skipped.push(stepName(s));
          continue;
        }
        await prisma.$executeRawUnsafe(s.sql);
        for (const fk of s.foreignKeys ?? []) await prisma.$executeRawUnsafe(fk);
        applied.push(stepName(s));
      } else await step(stepName(s), done, s.sql);
    }
    // APP-123 · first operators. Without this every admin gets 404 on /admin/app after the capability column ships.
    const grants = JSON.stringify(APP_ADMIN_CAPABILITIES);
    for (const email of bootstrapAdminEmails()) {
      // Plain string parameter: MariaDB (production) has no CAST(... AS JSON); its JSON column is LONGTEXT with a JSON check.
      const n = await prisma.$executeRawUnsafe(
        "UPDATE `User` SET `appAdminCapabilities` = ? WHERE LOWER(`email`) = ? AND `appAdminCapabilities` IS NULL",
        grants, email,
      );
      (n ? applied : skipped).push(`admin bootstrap ${email.replace(/^(.).*@/, "$1…@")}`);
    }
  } catch (err) {
    return { ok: false, applied, skipped, error: err instanceof Error ? err.message : String(err) };
  }
  // Worldwide Jobs lives in its own database: a failure there is reported but never fails the site's own migrations.
  if (worldEnabled()) {
    try {
      const w = await runWorldMigrations();
      applied.push(...w.applied);
      skipped.push(...w.skipped);
    } catch (err) {
      skipped.push(`world failed: ${err instanceof Error ? err.message.slice(0, 160) : "error"}`);
    }
  }
  return { ok: true, applied, skipped };
}

