-- AlterTable
ALTER TABLE `AcademyLearner` ADD COLUMN `entryJobSlug` VARCHAR(191) NULL,
    ADD COLUMN `trialCoverage` VARCHAR(12) NULL;

-- AlterTable
ALTER TABLE `ProApplication` ADD COLUMN `preparedAt` DATETIME(3) NULL,
    ADD COLUMN `preparedMessage` TEXT NULL,
    ADD COLUMN `preparedRate` JSON NULL;

-- AlterTable
ALTER TABLE `FinEntry` ADD COLUMN `earningPeriod` VARCHAR(7) NULL,
    ADD COLUMN `importOrigin` VARCHAR(12) NULL;

-- AlterTable
ALTER TABLE `ProSession` ADD COLUMN `importCurrency` VARCHAR(3) NULL,
    ADD COLUMN `timeKind` VARCHAR(16) NULL;

-- CreateTable
CREATE TABLE `FinStatement` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `period` VARCHAR(7) NOT NULL,
    `platform` VARCHAR(80) NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `expectedCents` INTEGER NOT NULL,
    `explanation` VARCHAR(300) NULL,
    `closedAt` DATETIME(3) NULL,
    `firstClosedAt` DATETIME(3) NULL,
    `history` JSON NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `FinStatement_accountId_period_platform_currency_key`(`accountId`, `period`, `platform`, `currency`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MatchFeedback` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `jobRef` VARCHAR(191) NOT NULL,
    `matchId` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(16) NOT NULL,
    `issue` VARCHAR(16) NULL,
    `source` TEXT NULL,
    `minRate` INTEGER NULL,
    `currency` VARCHAR(3) NULL,
    `excludedArea` VARCHAR(80) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `MatchFeedback_accountId_jobRef_key`(`accountId`, `jobRef`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

