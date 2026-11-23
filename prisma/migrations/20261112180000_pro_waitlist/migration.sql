-- SOJI Pro founder waitlist (spec ESPECIFICACAO_SOJI_PRO_PROMO_2026-11-12 §3). Mirror of APP_STEPS in src/lib/app/migration-sql.ts.
CREATE TABLE `ProWaitlist` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `tokenHash` VARCHAR(64) NOT NULL,
    `tokenAt` DATETIME(3) NOT NULL,
    `consentAt` DATETIME(3) NOT NULL,
    `confirmedAt` DATETIME(3) NULL,
    `wave` INTEGER NULL,
    `seat` INTEGER NULL,
    `source` VARCHAR(40) NULL,
    `mailedAt` DATETIME(3) NULL,
    `mailError` VARCHAR(300) NULL,
    `convertedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ProWaitlist_email_key`(`email`),
    UNIQUE INDEX `ProWaitlist_tokenHash_key`(`tokenHash`),
    UNIQUE INDEX `ProWaitlist_wave_seat_key`(`wave`, `seat`),
    INDEX `ProWaitlist_confirmedAt_idx`(`confirmedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
