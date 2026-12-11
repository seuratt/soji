-- Funnel audit (2026-12-11) · additive. Where an App sign-up came from (?src=), to measure which entry converts.
ALTER TABLE `AcademyLearner` ADD COLUMN `signupSrc` VARCHAR(24) NULL;
