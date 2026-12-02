-- CreateTable
CREATE TABLE `LandingConversion` (
    `id` VARCHAR(191) NOT NULL,
    `day` DATE NOT NULL,
    `landingType` VARCHAR(16) NOT NULL,
    `source` VARCHAR(8) NOT NULL,
    `event` VARCHAR(16) NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `LandingConversion_day_landingType_source_event_key`(`day`, `landingType`, `source`, `event`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
