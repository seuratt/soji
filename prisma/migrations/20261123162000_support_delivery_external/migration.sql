-- CreateTable
CREATE TABLE `SupportDelivery` (
    `eventId` VARCHAR(191) NOT NULL,
    `bellAt` DATETIME(3) NULL,
    `emailState` VARCHAR(12) NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `attemptedAt` DATETIME(3) NULL,
    `provider` VARCHAR(16) NULL,
    `providerId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SupportDelivery_emailState_createdAt_idx`(`emailState`, `createdAt`),
    PRIMARY KEY (`eventId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SupportExternalRequest` (
    `id` VARCHAR(36) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `subject` VARCHAR(160) NULL,
    `body` TEXT NULL,
    `ticketId` VARCHAR(191) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastLinkAt` DATETIME(3) NULL,
    `linkHash` VARCHAR(64) NULL,
    `linkExpiresAt` DATETIME(3) NULL,
    `sessionHash` VARCHAR(64) NULL,
    `sessionExpiresAt` DATETIME(3) NULL,

    UNIQUE INDEX `SupportExternalRequest_ticketId_key`(`ticketId`),
    UNIQUE INDEX `SupportExternalRequest_linkHash_key`(`linkHash`),
    UNIQUE INDEX `SupportExternalRequest_sessionHash_key`(`sessionHash`),
    INDEX `SupportExternalRequest_email_verifiedAt_idx`(`email`, `verifiedAt`),
    INDEX `SupportExternalRequest_verifiedAt_createdAt_idx`(`verifiedAt`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SupportRateBucket` (
    `key` VARCHAR(64) NOT NULL,
    `hits` INTEGER NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `SupportRateBucket_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SupportDelivery` ADD CONSTRAINT `SupportDelivery_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `SupportEvent`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

