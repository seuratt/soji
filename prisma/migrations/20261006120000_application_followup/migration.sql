-- AlterTable
ALTER TABLE `JobApplication` ADD COLUMN `autoEmail` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `clickedAt` DATETIME(3) NULL,
    ADD COLUMN `completedAt` DATETIME(3) NULL,
    ADD COLUMN `emailSentAt` DATETIME(3) NULL,
    ADD COLUMN `emailSkipReason` VARCHAR(191) NULL,
    ADD COLUMN `lastReminderAt` DATETIME(3) NULL,
    ADD COLUMN `locale` VARCHAR(191) NOT NULL DEFAULT 'en',
    ADD COLUMN `reminderCount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `remindersOptOut` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `token` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `EmailLog` (
    `id` VARCHAR(191) NOT NULL,
    `to` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(191) NOT NULL,
    `subject` VARCHAR(191) NOT NULL,
    `applicationIds` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `error` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EmailLog_createdAt_idx`(`createdAt`),
    INDEX `EmailLog_to_idx`(`to`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AppSetting` (
    `key` VARCHAR(191) NOT NULL,
    `value` TEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `JobApplication_token_key` ON `JobApplication`(`token`);

