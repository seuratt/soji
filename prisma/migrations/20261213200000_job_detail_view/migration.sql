-- Onda B · job details a free account opened in the App per week (additive).
CREATE TABLE IF NOT EXISTS `JobDetailView` (
    `id` VARCHAR(191) NOT NULL,
    `accountId` VARCHAR(191) NOT NULL,
    `jobRef` VARCHAR(200) NOT NULL,
    `week` VARCHAR(10) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `JobDetailView_accountId_week_jobRef_key`(`accountId`, `week`, `jobRef`),
    INDEX `JobDetailView_accountId_week_idx`(`accountId`, `week`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
