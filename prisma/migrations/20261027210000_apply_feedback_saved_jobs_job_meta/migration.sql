-- ApplyFeedback: aggregated answers to "Did you apply?" (no personal data).
CREATE TABLE `ApplyFeedback` (`id` VARCHAR(191) NOT NULL, `jobSlug` VARCHAR(191) NOT NULL, `answer` VARCHAR(16) NOT NULL, `locale` VARCHAR(8) NOT NULL, `day` DATE NOT NULL, `count` INTEGER NOT NULL DEFAULT 0, UNIQUE INDEX `ApplyFeedback_jobSlug_answer_locale_day_key`(`jobSlug`, `answer`, `locale`, `day`), PRIMARY KEY (`id`)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- SavedJob: roles a subscriber chose to keep (email association is optional).
CREATE TABLE `SavedJob` (`id` VARCHAR(191) NOT NULL, `subscriberId` VARCHAR(191) NOT NULL, `jobSlug` VARCHAR(191) NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX `SavedJob_subscriberId_jobSlug_key`(`subscriberId`, `jobSlug`), INDEX `SavedJob_subscriberId_idx`(`subscriberId`), PRIMARY KEY (`id`)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- Job.meta: optional extra facts (hoursPerWeek, payCadence, process).
ALTER TABLE `Job` ADD COLUMN `meta` JSON NULL;
