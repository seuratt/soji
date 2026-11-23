-- CV Rebuild (paid product): completion answers, regeneration counter, refund/fail bookkeeping, Stripe event log
ALTER TABLE `CvReview` ADD COLUMN `fills` JSON NULL,
    ADD COLUMN `regenCount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `refundRequestedAt` DATETIME(3) NULL,
    ADD COLUMN `failReason` VARCHAR(200) NULL,
    ADD COLUMN `recheckScore` INTEGER NULL;

CREATE TABLE `StripeEvent` (
    `id` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
