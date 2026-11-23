/**
 * Production schema for SOJI Academy, as idempotent steps for /api/cron/migrate (the host deploy does not run `prisma migrate deploy`).
 * Generated from prisma/migrations/20261106120000_academy/migration.sql; keep both in step. Tables are created in an order that
 * satisfies the foreign keys.
 */
export const ACADEMY_TABLES: { table: string; create: string; foreignKeys: string[] }[] = [
  {
    table: "AcademyModule",
    create: "CREATE TABLE `AcademyModule` ( `id` VARCHAR(191) NOT NULL, `slug` VARCHAR(191) NOT NULL, `order` INTEGER NOT NULL, `free` BOOLEAN NOT NULL DEFAULT false, `minutes` INTEGER NOT NULL DEFAULT 30, `published` BOOLEAN NOT NULL DEFAULT false, UNIQUE INDEX `AcademyModule_slug_key`(`slug`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [],
  },
  {
    table: "AcademyModuleTranslation",
    create: "CREATE TABLE `AcademyModuleTranslation` ( `id` VARCHAR(191) NOT NULL, `moduleId` VARCHAR(191) NOT NULL, `locale` VARCHAR(8) NOT NULL, `title` VARCHAR(191) NOT NULL, `summary` TEXT NOT NULL, `goals` TEXT NOT NULL, UNIQUE INDEX `AcademyModuleTranslation_moduleId_locale_key`(`moduleId`, `locale`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyModuleTranslation` ADD CONSTRAINT `AcademyModuleTranslation_moduleId_fkey` FOREIGN KEY (`moduleId`) REFERENCES `AcademyModule`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyStep",
    create: "CREATE TABLE `AcademyStep` ( `id` VARCHAR(191) NOT NULL, `moduleId` VARCHAR(191) NOT NULL, `order` INTEGER NOT NULL, `kind` VARCHAR(16) NOT NULL, `free` BOOLEAN NOT NULL DEFAULT false, UNIQUE INDEX `AcademyStep_moduleId_order_key`(`moduleId`, `order`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyStep` ADD CONSTRAINT `AcademyStep_moduleId_fkey` FOREIGN KEY (`moduleId`) REFERENCES `AcademyModule`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyStepTranslation",
    create: "CREATE TABLE `AcademyStepTranslation` ( `id` VARCHAR(191) NOT NULL, `stepId` VARCHAR(191) NOT NULL, `locale` VARCHAR(8) NOT NULL, `title` VARCHAR(191) NOT NULL, `body` LONGTEXT NOT NULL, UNIQUE INDEX `AcademyStepTranslation_stepId_locale_key`(`stepId`, `locale`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyStepTranslation` ADD CONSTRAINT `AcademyStepTranslation_stepId_fkey` FOREIGN KEY (`stepId`) REFERENCES `AcademyStep`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyQuestion",
    create: "CREATE TABLE `AcademyQuestion` ( `id` VARCHAR(191) NOT NULL, `moduleId` VARCHAR(191) NULL, `type` VARCHAR(16) NOT NULL, `correct` TEXT NOT NULL, `inExam` BOOLEAN NOT NULL DEFAULT true, `published` BOOLEAN NOT NULL DEFAULT false, PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyQuestion` ADD CONSTRAINT `AcademyQuestion_moduleId_fkey` FOREIGN KEY (`moduleId`) REFERENCES `AcademyModule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyQuestionTranslation",
    create: "CREATE TABLE `AcademyQuestionTranslation` ( `id` VARCHAR(191) NOT NULL, `questionId` VARCHAR(191) NOT NULL, `locale` VARCHAR(8) NOT NULL, `prompt` TEXT NOT NULL, `options` TEXT NOT NULL, `explanation` TEXT NOT NULL, `topic` VARCHAR(191) NOT NULL DEFAULT '', UNIQUE INDEX `AcademyQuestionTranslation_questionId_locale_key`(`questionId`, `locale`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyQuestionTranslation` ADD CONSTRAINT `AcademyQuestionTranslation_questionId_fkey` FOREIGN KEY (`questionId`) REFERENCES `AcademyQuestion`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyLearner",
    create: "CREATE TABLE `AcademyLearner` ( `id` VARCHAR(191) NOT NULL, `email` VARCHAR(191) NOT NULL, `name` VARCHAR(191) NOT NULL, `locale` VARCHAR(8) NOT NULL DEFAULT 'en', `passwordHash` VARCHAR(191) NULL, `emailVerifiedAt` DATETIME(3) NULL, `failedLogins` INTEGER NOT NULL DEFAULT 0, `lockedUntil` DATETIME(3) NULL, `paidAt` DATETIME(3) NULL, `stripeSessionId` VARCHAR(191) NULL, `amountCents` INTEGER NULL, `refundedAt` DATETIME(3) NULL, `showFullName` BOOLEAN NOT NULL DEFAULT false, `newsletterOptIn` BOOLEAN NOT NULL DEFAULT false, `src` VARCHAR(80) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `deletedAt` DATETIME(3) NULL, `reminderSentAt` DATETIME(3) NULL, UNIQUE INDEX `AcademyLearner_email_key`(`email`), UNIQUE INDEX `AcademyLearner_stripeSessionId_key`(`stripeSessionId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [],
  },
  {
    table: "AcademyAuthToken",
    create: "CREATE TABLE `AcademyAuthToken` ( `id` VARCHAR(191) NOT NULL, `learnerId` VARCHAR(191) NOT NULL, `purpose` VARCHAR(24) NOT NULL, `tokenHash` VARCHAR(191) NOT NULL, `expiresAt` DATETIME(3) NOT NULL, `usedAt` DATETIME(3) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX `AcademyAuthToken_tokenHash_key`(`tokenHash`), INDEX `AcademyAuthToken_learnerId_idx`(`learnerId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyAuthToken` ADD CONSTRAINT `AcademyAuthToken_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `AcademyLearner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademySession",
    create: "CREATE TABLE `AcademySession` ( `id` VARCHAR(191) NOT NULL, `learnerId` VARCHAR(191) NOT NULL, `tokenHash` VARCHAR(191) NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `lastSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `country` VARCHAR(2) NULL, `ipHash` VARCHAR(64) NULL, `revokedAt` DATETIME(3) NULL, UNIQUE INDEX `AcademySession_tokenHash_key`(`tokenHash`), INDEX `AcademySession_learnerId_idx`(`learnerId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademySession` ADD CONSTRAINT `AcademySession_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `AcademyLearner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyStepProgress",
    create: "CREATE TABLE `AcademyStepProgress` ( `id` VARCHAR(191) NOT NULL, `learnerId` VARCHAR(191) NOT NULL, `stepId` VARCHAR(191) NOT NULL, `completedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX `AcademyStepProgress_learnerId_stepId_key`(`learnerId`, `stepId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyStepProgress` ADD CONSTRAINT `AcademyStepProgress_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `AcademyLearner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE",
      "ALTER TABLE `AcademyStepProgress` ADD CONSTRAINT `AcademyStepProgress_stepId_fkey` FOREIGN KEY (`stepId`) REFERENCES `AcademyStep`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyProgress",
    create: "CREATE TABLE `AcademyProgress` ( `id` VARCHAR(191) NOT NULL, `learnerId` VARCHAR(191) NOT NULL, `moduleId` VARCHAR(191) NOT NULL, `completedAt` DATETIME(3) NULL, `bestScore` INTEGER NOT NULL DEFAULT 0, UNIQUE INDEX `AcademyProgress_learnerId_moduleId_key`(`learnerId`, `moduleId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyProgress` ADD CONSTRAINT `AcademyProgress_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `AcademyLearner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE",
      "ALTER TABLE `AcademyProgress` ADD CONSTRAINT `AcademyProgress_moduleId_fkey` FOREIGN KEY (`moduleId`) REFERENCES `AcademyModule`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyAttempt",
    create: "CREATE TABLE `AcademyAttempt` ( `id` VARCHAR(191) NOT NULL, `learnerId` VARCHAR(191) NOT NULL, `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `endsAt` DATETIME(3) NOT NULL, `submittedAt` DATETIME(3) NULL, `questionIds` TEXT NOT NULL, `answers` LONGTEXT NULL, `score` INTEGER NULL, `passed` BOOLEAN NULL, `locale` VARCHAR(8) NOT NULL DEFAULT 'en', INDEX `AcademyAttempt_learnerId_idx`(`learnerId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyAttempt` ADD CONSTRAINT `AcademyAttempt_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `AcademyLearner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "AcademyCertificate",
    create: "CREATE TABLE `AcademyCertificate` ( `id` VARCHAR(191) NOT NULL, `learnerId` VARCHAR(191) NOT NULL, `code` VARCHAR(16) NOT NULL, `displayName` VARCHAR(191) NULL, `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `courseVersion` VARCHAR(16) NOT NULL DEFAULT '1', `revokedAt` DATETIME(3) NULL, `revokedReason` VARCHAR(24) NULL, `replacedById` VARCHAR(191) NULL, `locale` VARCHAR(8) NOT NULL DEFAULT 'en', UNIQUE INDEX `AcademyCertificate_code_key`(`code`), INDEX `AcademyCertificate_learnerId_idx`(`learnerId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `AcademyCertificate` ADD CONSTRAINT `AcademyCertificate_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `AcademyLearner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
  {
    table: "CvVoucher",
    create: "CREATE TABLE `CvVoucher` ( `id` VARCHAR(191) NOT NULL, `learnerId` VARCHAR(191) NOT NULL, `code` VARCHAR(24) NOT NULL, `level` INTEGER NOT NULL DEFAULT 2, `expiresAt` DATETIME(3) NOT NULL, `usedByReviewId` VARCHAR(191) NULL, `usedAt` DATETIME(3) NULL, `revokedAt` DATETIME(3) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX `CvVoucher_code_key`(`code`), INDEX `CvVoucher_learnerId_idx`(`learnerId`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    foreignKeys: [
      "ALTER TABLE `CvVoucher` ADD CONSTRAINT `CvVoucher_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `AcademyLearner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE"
    ],
  },
];
