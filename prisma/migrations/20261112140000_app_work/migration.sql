-- CVs / Vagas SOJI / Trabalhos (spec 2026-11-12). Additive only.
ALTER TABLE `CvVersion` ADD COLUMN `sectionOrder` JSON NULL;
ALTER TABLE `FinEntry` ADD COLUMN `workId` VARCHAR(191) NULL;
CREATE INDEX `FinEntry_workId_idx` ON `FinEntry`(`workId`);

-- CreateTable
CREATE TABLE `ProWork` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `applicationId` VARCHAR(191) NULL,
    `title` VARCHAR(200) NOT NULL,
    `company` VARCHAR(120) NULL,
    `payType` VARCHAR(8) NOT NULL DEFAULT 'HOURLY',
    `fixedPeriod` VARCHAR(8) NULL,
    `rateCents` INTEGER NULL,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `startDate` DATE NULL,
    `endDate` DATE NULL,
    `status` VARCHAR(8) NOT NULL DEFAULT 'ACTIVE',
    `notes` VARCHAR(1000) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProWork_accountId_status_idx`(`accountId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
