-- SOJI App tables (spec §7.2–7.8, tickets APP-012..APP-016).
-- CreateTable
CREATE TABLE `ProProfile` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `headline` VARCHAR(160) NULL,
    `summary` TEXT NULL,
    `country` VARCHAR(2) NULL,
    `workAuth` JSON NULL,
    `languages` JSON NULL,
    `paymentMethods` JSON NULL,
    `targetRoles` JSON NULL,
    `minHourlyUsd` INTEGER NULL,
    `hoursPerWeek` INTEGER NULL,
    `timezones` JSON NULL,
    `excludedPlatforms` JSON NULL,
    `links` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ProProfile_accountId_key`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProCvFile` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `fileType` VARCHAR(100) NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `fileData` LONGBLOB NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ProCvFile_accountId_key`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProExperience` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `company` VARCHAR(160) NULL,
    `startDate` VARCHAR(7) NULL,
    `endDate` VARCHAR(7) NULL,
    `current` BOOLEAN NOT NULL DEFAULT false,
    `bullets` JSON NULL,
    `order` INTEGER NOT NULL DEFAULT 0,

    INDEX `ProExperience_accountId_idx`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProEducation` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `school` VARCHAR(160) NOT NULL,
    `degree` VARCHAR(160) NULL,
    `field` VARCHAR(160) NULL,
    `startDate` VARCHAR(7) NULL,
    `endDate` VARCHAR(7) NULL,
    `order` INTEGER NOT NULL DEFAULT 0,

    INDEX `ProEducation_accountId_idx`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProSkill` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `level` INTEGER NULL,
    `years` INTEGER NULL,

    UNIQUE INDEX `ProSkill_accountId_name_key`(`accountId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProCertificate` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `issuer` VARCHAR(160) NULL,
    `date` VARCHAR(10) NULL,
    `url` VARCHAR(500) NULL,
    `academyCertId` VARCHAR(191) NULL,

    INDEX `ProCertificate_accountId_idx`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CvVersion` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `source` VARCHAR(16) NOT NULL,
    `jobId` VARCHAR(191) NULL,
    `locale` VARCHAR(8) NOT NULL,
    `doc` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CvVersion_accountId_idx`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProApplication` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `jobSlug` VARCHAR(191) NULL,
    `externalUrl` VARCHAR(500) NULL,
    `title` VARCHAR(200) NOT NULL,
    `company` VARCHAR(120) NULL,
    `status` VARCHAR(16) NOT NULL,
    `appliedAt` DATETIME(3) NULL,
    `lastChangeAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `remindAt` DATETIME(3) NULL,
    `remindSentAt` DATETIME(3) NULL,
    `eventAt` DATETIME(3) NULL,
    `eventKind` VARCHAR(16) NULL,
    `cvVersionId` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `source` VARCHAR(16) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ProApplication_accountId_status_idx`(`accountId`, `status`),
    INDEX `ProApplication_remindAt_idx`(`remindAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProApplicationEvent` (
    `id` VARCHAR(191) NOT NULL,
    `applicationId` VARCHAR(191) NOT NULL,
    `from` VARCHAR(16) NULL,
    `to` VARCHAR(16) NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ProApplicationEvent_applicationId_idx`(`applicationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JobAlertPref` (
    `accountId` VARCHAR(191) NOT NULL,
    `frequency` VARCHAR(8) NOT NULL DEFAULT 'WEEKLY',
    `lastSentAt` DATETIME(3) NULL,
    `filters` JSON NULL,

    PRIMARY KEY (`accountId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AppNotification` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(24) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `body` VARCHAR(500) NULL,
    `href` VARCHAR(300) NULL,
    `readAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AppNotification_accountId_readAt_idx`(`accountId`, `readAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SubEvent` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(24) NOT NULL,
    `amountCents` INTEGER NULL,
    `stripeRef` VARCHAR(191) NULL,
    `meta` JSON NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SubEvent_accountId_idx`(`accountId`),
    INDEX `SubEvent_type_at_idx`(`type`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CancelReason` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(20) NOT NULL,
    `text` VARCHAR(1000) NULL,
    `testimonialOk` BOOLEAN NOT NULL DEFAULT false,
    `testimonial` TEXT NULL,
    `anonymous` BOOLEAN NOT NULL DEFAULT true,
    `approvedAt` DATETIME(3) NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CancelReason_accountId_idx`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AdminAccessLog` (
    `id` VARCHAR(191) NOT NULL,
    `adminEmail` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(16) NOT NULL,
    `field` VARCHAR(80) NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AdminAccessLog_accountId_idx`(`accountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JobReport` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `jobRef` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(40) NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `JobReport_jobRef_idx`(`jobRef`),
    UNIQUE INDEX `JobReport_accountId_jobRef_key`(`accountId`, `jobRef`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

