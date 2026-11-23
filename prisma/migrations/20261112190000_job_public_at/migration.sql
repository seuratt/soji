-- SOJI Pro early access. Mirror of APP_STEPS in src/lib/app/migration-sql.ts.
ALTER TABLE `Job` ADD COLUMN `publicAt` DATETIME(3) NULL;
CREATE INDEX `Job_publicAt_idx` ON `Job`(`publicAt`);
