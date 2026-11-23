ALTER TABLE `AcademyLearner` ADD COLUMN `founderWindowEndsAt` DATETIME(3) NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `checkoutRef` VARCHAR(36) NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `checkoutSessionId` VARCHAR(191) NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `checkoutReviewAt` DATETIME(3) NULL;
ALTER TABLE `TrialNotice` ADD COLUMN `claimedUntil` DATETIME(3) NULL;
