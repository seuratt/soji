-- APP-552 · "Candidatar" flow: when the listing was opened from the flow, the "Já te candidataste?" answer, the 2-day
-- reminder in Hoje, and message-only preparations (the person keeps their own CV). Additive, nullable.
ALTER TABLE `ProApplication` ADD COLUMN `listingOpenedAt` DATETIME(3) NULL;
ALTER TABLE `ProApplication` ADD COLUMN `applyAskedAt` DATETIME(3) NULL;
ALTER TABLE `ProApplication` ADD COLUMN `applyLaterAt` DATETIME(3) NULL;
ALTER TABLE `ProApplication` ADD COLUMN `applyReminderDoneAt` DATETIME(3) NULL;
ALTER TABLE `JobPrep` ADD COLUMN `kind` VARCHAR(8) NULL;
ALTER TABLE `ProApplication` ADD COLUMN `cvChoice` VARCHAR(8) NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `jobPrepConsentAt` DATETIME(3) NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `jobPrepConsentVersion` VARCHAR(16) NULL;
