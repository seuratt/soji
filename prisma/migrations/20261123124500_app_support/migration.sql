CREATE TABLE `SupportTicket` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NULL,
    `externalRequestId` VARCHAR(36) NULL,
    `requestKey` VARCHAR(36) NOT NULL,
    `category` VARCHAR(24) NOT NULL,
    `subject` VARCHAR(160) NOT NULL,
    `contextKind` VARCHAR(24) NULL,
    `contextId` VARCHAR(191) NULL,
    `previousTicketId` VARCHAR(191) NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'NEW',
    `priority` VARCHAR(12) NOT NULL DEFAULT 'NORMAL',
    `assigneeId` VARCHAR(191) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastPublicAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `firstUnansweredAt` DATETIME(3) NULL,
    `resolvedAt` DATETIME(3) NULL,

    UNIQUE INDEX `SupportTicket_externalRequestId_key`(`externalRequestId`),
    INDEX `SupportTicket_accountId_lastPublicAt_idx`(`accountId`, `lastPublicAt`),
    INDEX `SupportTicket_status_firstUnansweredAt_idx`(`status`, `firstUnansweredAt`),
    INDEX `SupportTicket_assigneeId_status_idx`(`assigneeId`, `status`),
    INDEX `SupportTicket_status_resolvedAt_idx`(`status`, `resolvedAt`),
    UNIQUE INDEX `SupportTicket_accountId_requestKey_key`(`accountId`, `requestKey`),
    PRIMARY KEY (`id`),
    CONSTRAINT `SupportTicket_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `AcademyLearner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SupportEvent` (
    `id` VARCHAR(191) NOT NULL,
    `ticketId` VARCHAR(191) NOT NULL,
    `sequence` INTEGER NOT NULL,
    `kind` VARCHAR(24) NOT NULL,
    `actorKind` VARCHAR(12) NOT NULL,
    `operatorId` VARCHAR(191) NULL,
    `requestKey` VARCHAR(64) NOT NULL,
    `requestHash` VARCHAR(64) NOT NULL,
    `fromStatus` VARCHAR(24) NULL,
    `toStatus` VARCHAR(24) NOT NULL,
    `assigneeId` VARCHAR(191) NULL,
    `priority` VARCHAR(12) NULL,
    `reason` VARCHAR(32) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `SupportEvent_ticketId_sequence_key`(`ticketId`, `sequence`),
    UNIQUE INDEX `SupportEvent_ticketId_requestKey_key`(`ticketId`, `requestKey`),
    PRIMARY KEY (`id`),
    CONSTRAINT `SupportEvent_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `SupportTicket`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SupportMessage` (
    `eventId` VARCHAR(191) NOT NULL,
    `visibility` VARCHAR(8) NOT NULL,
    `body` TEXT NOT NULL,

    PRIMARY KEY (`eventId`),
    CONSTRAINT `SupportMessage_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `SupportEvent`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
