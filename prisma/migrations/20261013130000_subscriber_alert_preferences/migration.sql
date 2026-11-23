-- AlterTable
ALTER TABLE `NewsletterSubscriber` ADD COLUMN `country` VARCHAR(191) NULL,
    ADD COLUMN `fields` TEXT NULL,
    ADD COLUMN `minPay` INTEGER NULL;
