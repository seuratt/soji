-- APP-130: per-type e-mail choices.
ALTER TABLE `AcademyLearner` ADD COLUMN `emailPrefs` JSON NULL;
