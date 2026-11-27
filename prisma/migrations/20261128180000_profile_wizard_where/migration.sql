-- APP-546 B · wizard "Onde e como": workplaces, remote scope, time zone, cities and distance, nationalities, where the person may work, relocation, visa, remote abroad.
ALTER TABLE `ProProfile` ADD COLUMN `workplaces` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `remoteScope` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `tzRange` VARCHAR(8) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `cities` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `maxDistanceKm` INTEGER NULL;
ALTER TABLE `ProProfile` ADD COLUMN `nationalities` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `workCountries` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `relocate` VARCHAR(12) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `relocateCountries` JSON NULL;
ALTER TABLE `ProProfile` ADD COLUMN `relocateWhen` VARCHAR(8) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `visaNeed` VARCHAR(8) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `remoteAbroad` BOOLEAN NULL;
