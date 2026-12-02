-- APP-554 fix round 1 · additive: milestones/celebrate queue/goal history on the state, quality snapshot and source event
-- on the ledger, and an incremental daily summary table. Nothing is dropped or renamed.
ALTER TABLE `ProGameState` ADD COLUMN `milestones` JSON NULL;
ALTER TABLE `ProGameState` ADD COLUMN `celebrate` JSON NULL;
ALTER TABLE `ProGameState` ADD COLUMN `goalHistory` JSON NULL;
ALTER TABLE `ProGameState` ADD COLUMN `lastActiveDay` VARCHAR(10) NULL;
ALTER TABLE `ProGameEvent` ADD COLUMN `tier` VARCHAR(8) NOT NULL DEFAULT 'meta';
ALTER TABLE `ProGameEvent` ADD COLUMN `quality` INTEGER NOT NULL DEFAULT 0;
ALTER TABLE `ProGameEvent` ADD COLUMN `src` VARCHAR(191) NULL;
CREATE INDEX `ProGameEvent_accountId_src_idx` ON `ProGameEvent`(`accountId`, `src`);
CREATE TABLE `ProGameDaily` ( `id` VARCHAR(191) NOT NULL, `accountId` VARCHAR(191) NOT NULL, `day` VARCHAR(10) NOT NULL, `views` INTEGER NOT NULL DEFAULT 0, `saves` INTEGER NOT NULL DEFAULT 0, `cv` INTEGER NOT NULL DEFAULT 0, `statusLogs` INTEGER NOT NULL DEFAULT 0, `followups` INTEGER NOT NULL DEFAULT 0, `applyCv` INTEGER NOT NULL DEFAULT 0, `quality` INTEGER NOT NULL DEFAULT 0, `qualityXp` INTEGER NOT NULL DEFAULT 0, `lowXp` INTEGER NOT NULL DEFAULT 0, `bonusXp` INTEGER NOT NULL DEFAULT 0, `rejections` INTEGER NOT NULL DEFAULT 0, `updatedAt` DATETIME(3) NOT NULL, UNIQUE INDEX `ProGameDaily_accountId_day_key`(`accountId`, `day`), PRIMARY KEY (`id`) ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
