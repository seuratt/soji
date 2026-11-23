-- AlterTable
ALTER TABLE `NewsletterSubscriber` ADD COLUMN `token` VARCHAR(191) NULL,
    ADD COLUMN `unsubscribedAt` DATETIME(3) NULL;

-- Backfill: every existing subscriber gets an unsubscribe token
UPDATE `NewsletterSubscriber` SET `token` = REPLACE(UUID(), '-', '') WHERE `token` IS NULL;

-- CreateIndex
CREATE UNIQUE INDEX `NewsletterSubscriber_token_key` ON `NewsletterSubscriber`(`token`);
