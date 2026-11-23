-- AlterTable
ALTER TABLE `NewsletterSubscriber` ADD COLUMN `signupSource` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `PageHit` (
    `id` VARCHAR(191) NOT NULL,
    `day` DATE NOT NULL,
    `path` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `source` VARCHAR(16) NOT NULL,
    `country` VARCHAR(8) NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `PageHit_day_path_locale_source_country_key`(`day`, `path`, `locale`, `source`, `country`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
