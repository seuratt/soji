-- CreateTable
CREATE TABLE `JobPrep` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `jobRef` VARCHAR(200) NOT NULL,
    `jobTitle` VARCHAR(300) NOT NULL,
    `company` VARCHAR(160) NOT NULL,
    `versionId` VARCHAR(191) NOT NULL,
    `note` VARCHAR(300) NULL,
    `status` VARCHAR(10) NOT NULL,
    `weekOf` DATE NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `leaseUntil` DATETIME(3) NULL,
    `resultVersionId` VARCHAR(191) NULL,
    `applicationId` VARCHAR(191) NULL,
    `message` TEXT NULL,
    `report` JSON NULL,
    `error` VARCHAR(500) NULL,
    `model` VARCHAR(40) NULL,
    `inputTokens` INTEGER NULL,
    `outputTokens` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finishedAt` DATETIME(3) NULL,

    INDEX `JobPrep_accountId_weekOf_idx`(`accountId`, `weekOf`),
    INDEX `JobPrep_accountId_jobRef_idx`(`accountId`, `jobRef`),
    INDEX `JobPrep_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

