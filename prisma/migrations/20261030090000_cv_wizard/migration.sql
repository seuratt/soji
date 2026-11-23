-- v2 wizard answers, SOJI matches and the product level bought
ALTER TABLE `CvReview` ADD COLUMN `prefs` JSON NULL;
ALTER TABLE `CvReview` ADD COLUMN `matchCount` INTEGER NULL;
ALTER TABLE `CvReview` ADD COLUMN `matchedJobIds` JSON NULL;
ALTER TABLE `CvReview` ADD COLUMN `tier` INTEGER NULL;
