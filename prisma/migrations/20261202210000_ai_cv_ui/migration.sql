-- APP-557/558 · AI UI: preparation language, gap answers and confirmed facts, per-change accept/decline. Additive.
ALTER TABLE `JobPrep` ADD COLUMN `language` VARCHAR(5) NULL;
ALTER TABLE `JobPrep` ADD COLUMN `gapAnswers` JSON NULL;
ALTER TABLE `JobPrep` ADD COLUMN `confirmed` JSON NULL;
ALTER TABLE `CvVersion` ADD COLUMN `aiDoc` JSON NULL;
ALTER TABLE `CvVersion` ADD COLUMN `aiDeclined` JSON NULL;
