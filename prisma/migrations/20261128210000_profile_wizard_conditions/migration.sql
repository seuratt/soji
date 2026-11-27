-- APP-546 C · wizard "Experiência" and "Condições": level, education, situation and search time, minimum pay per kind of work, notice period, schedules, company size, accessibility notes.
ALTER TABLE `ProProfile` ADD COLUMN `seniority` VARCHAR(12) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `educationLevel` VARCHAR(12) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `situation` VARCHAR(12) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `searchingFor` VARCHAR(8) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `minPay` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `noticePeriod` VARCHAR(8) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `schedules` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `companySizes` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `inclusiveHints` BOOLEAN NULL;
