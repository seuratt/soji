-- AlterTable
ALTER TABLE `AcademyLearner` ADD COLUMN `financeCurrency` VARCHAR(3) NOT NULL DEFAULT 'EUR';

-- CreateTable
CREATE TABLE `FinEntry` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(8) NOT NULL,
    `date` DATE NOT NULL,
    `platform` VARCHAR(80) NULL,
    `project` VARCHAR(120) NULL,
    `category` VARCHAR(40) NULL,
    `amountCents` INTEGER NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `fxRate` DECIMAL(14, 6) NULL,
    `baseCurrency` VARCHAR(3) NOT NULL,
    `amountBaseCents` INTEGER NULL,
    `hours` DECIMAL(6, 2) NULL,
    `status` VARCHAR(8) NOT NULL DEFAULT 'PAID',
    `noteEnc` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `FinEntry_accountId_date_idx`(`accountId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FinGoal` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `month` VARCHAR(7) NOT NULL,
    `targetCents` INTEGER NOT NULL,
    `currency` VARCHAR(3) NOT NULL,

    UNIQUE INDEX `FinGoal_accountId_month_key`(`accountId`, `month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

