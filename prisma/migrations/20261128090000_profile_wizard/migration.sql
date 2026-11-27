-- APP-544 · profile wizard after sign-up: goal, start, experience, equipment; wizard progress 0..10.
ALTER TABLE `ProProfile` ADD COLUMN `goal` VARCHAR(20) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `startWhen` VARCHAR(12) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `experience` VARCHAR(12) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `equipment` JSON NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `wizardStep` INTEGER NOT NULL DEFAULT 0;
