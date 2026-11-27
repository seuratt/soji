-- APP-546 · adaptive profile wizard: goals (several) + principal, kinds of work + principal, free-text titles, sectors; progress as a step id.
ALTER TABLE `ProProfile` ADD COLUMN `goals` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `goalMain` VARCHAR(20) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `workTypes` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `workTypeMain` VARCHAR(16) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `targetTitles` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `sectorsSeek` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `sectorsAvoid` JSON NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `wizardAt` VARCHAR(24) NULL;
