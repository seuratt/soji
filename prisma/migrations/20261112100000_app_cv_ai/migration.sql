-- CV AI and versions (spec ESPECIFICACAO_CV_IA_E_VERSOES_2026-11-12 §3). Additive only.
ALTER TABLE `CvVersion` ADD COLUMN `template` VARCHAR(16) NOT NULL DEFAULT 'classic';
ALTER TABLE `CvVersion` ADD COLUMN `score` INTEGER NULL;
ALTER TABLE `CvVersion` ADD COLUMN `scoreAt` DATETIME(3) NULL;
ALTER TABLE `CvVersion` ADD COLUMN `parentId` VARCHAR(191) NULL;
ALTER TABLE `CvVersion` ADD COLUMN `aiRequestId` VARCHAR(30) NULL;
CREATE INDEX `CvVersion_parentId_idx` ON `CvVersion`(`parentId`);
ALTER TABLE `AcademyLearner` ADD COLUMN `cvAiConsentAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `AiCvRequest` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `versionId` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(12) NOT NULL,
    `targetLocale` VARCHAR(8) NULL,
    `status` VARCHAR(10) NOT NULL,
    `weekOf` DATE NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `claimedAt` DATETIME(3) NULL,
    `leaseUntil` DATETIME(3) NULL,
    `resultVersionId` VARCHAR(191) NULL,
    `report` JSON NULL,
    `error` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finishedAt` DATETIME(3) NULL,

    INDEX `AiCvRequest_accountId_weekOf_idx`(`accountId`, `weekOf`),
    INDEX `AiCvRequest_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
