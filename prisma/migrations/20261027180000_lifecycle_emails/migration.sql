-- Lifecycle emails (welcome + day 3). Existing subscribers are marked as already handled so nobody gets a late "welcome".
ALTER TABLE `NewsletterSubscriber` ADD COLUMN `welcomeSentAt` DATETIME(3) NULL, ADD COLUMN `day3SentAt` DATETIME(3) NULL;
UPDATE `NewsletterSubscriber` SET `welcomeSentAt` = `createdAt`, `day3SentAt` = `createdAt`;
