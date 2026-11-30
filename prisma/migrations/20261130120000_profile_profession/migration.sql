-- APP-550 · detailed profile: main profession (ESCO occupation or free text) and up to 5 secondary areas with a level.
ALTER TABLE `ProProfile` ADD COLUMN `profession` VARCHAR(120) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `professionEsco` VARCHAR(40) NULL;
ALTER TABLE `ProProfile` ADD COLUMN `secondaryAreas` JSON NULL;
