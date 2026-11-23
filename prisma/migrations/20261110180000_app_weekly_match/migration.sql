-- CreateTable
CREATE TABLE `WeeklyMatch` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `weekOf` DATE NOT NULL,
    `status` VARCHAR(16) NOT NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `candidates` JSON NULL,
    `claimedAt` DATETIME(3) NULL,
    `leaseUntil` DATETIME(3) NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `jobs` JSON NULL,
    `gaps` JSON NULL,
    `error` TEXT NULL,
    `deliveredAt` DATETIME(3) NULL,
    `emailedAt` DATETIME(3) NULL,
    `lateNotifiedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `WeeklyMatch_status_weekOf_idx`(`status`, `weekOf`),
    UNIQUE INDEX `WeeklyMatch_accountId_weekOf_key`(`accountId`, `weekOf`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WeeklyMatchItem` (
    `id` VARCHAR(191) NOT NULL,
    `weeklyMatchId` VARCHAR(191) NOT NULL,
    `rank` INTEGER NOT NULL,
    `jobRef` VARCHAR(191) NOT NULL,
    `cvVersionId` VARCHAR(191) NULL,
    `message` TEXT NULL,
    `messageLocale` VARCHAR(8) NULL,
    `reportedAt` DATETIME(3) NULL,

    UNIQUE INDEX `WeeklyMatchItem_weeklyMatchId_rank_key`(`weeklyMatchId`, `rank`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

