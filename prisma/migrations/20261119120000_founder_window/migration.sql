-- Founder window + trial e-mails (spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 §5)
ALTER TABLE `ProWaitlist` ADD COLUMN `forfeitedAt` DATETIME(3) NULL;
ALTER TABLE `ProWaitlist` ADD COLUMN `accountId` VARCHAR(191) NULL;
ALTER TABLE `ProWaitlist` ADD COLUMN `linkTokenHash` VARCHAR(64) NULL;
ALTER TABLE `ProWaitlist` ADD COLUMN `linkTokenAt` DATETIME(3) NULL;
ALTER TABLE `ProWaitlist` ADD COLUMN `linkAccountId` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `ProWaitlist_accountId_key` ON `ProWaitlist`(`accountId`);
CREATE UNIQUE INDEX `ProWaitlist_linkTokenHash_key` ON `ProWaitlist`(`linkTokenHash`);
CREATE TABLE `TrialNotice` ( `id` VARCHAR(191) NOT NULL, `accountId` VARCHAR(191) NOT NULL, `kind` VARCHAR(24) NOT NULL, `dueAt` DATETIME(3) NOT NULL, `sentAt` DATETIME(3) NULL, `skippedAt` DATETIME(3) NULL, `error` VARCHAR(300) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX `TrialNotice_accountId_kind_key`(`accountId`, `kind`), INDEX `TrialNotice_dueAt_idx`(`dueAt`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
