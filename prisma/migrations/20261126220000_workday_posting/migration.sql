-- CreateTable
CREATE TABLE `WorkdayPosting` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(40) NOT NULL,
    `site` VARCHAR(120) NOT NULL,
    `path` VARCHAR(600) NOT NULL,
    `title` VARCHAR(300) NOT NULL,
    `state` VARCHAR(12) NOT NULL DEFAULT 'pending',
    `externalId` VARCHAR(191) NULL,
    `firstSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastSeenAt` DATETIME(3) NOT NULL,
    `missCount` INTEGER NOT NULL DEFAULT 0,
    `checkAt` DATETIME(3) NULL,

    UNIQUE INDEX `WorkdayPosting_key_key`(`key`),
    INDEX `WorkdayPosting_state_idx`(`state`),
    INDEX `WorkdayPosting_site_idx`(`site`),
    INDEX `WorkdayPosting_checkAt_idx`(`checkAt`),
    INDEX `WorkdayPosting_externalId_idx`(`externalId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
