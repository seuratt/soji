-- SOJI App: subscription columns on the single SOJI account (AcademyLearner). Spec §7.1, ticket APP-011.
ALTER TABLE `AcademyLearner`
    ADD COLUMN `plan` VARCHAR(20) NOT NULL DEFAULT 'FREE',
    ADD COLUMN `stripeCustomerId` VARCHAR(191) NULL,
    ADD COLUMN `stripeSubId` VARCHAR(191) NULL,
    ADD COLUMN `currentPeriodEnd` DATETIME(3) NULL,
    ADD COLUMN `trialEndsAt` DATETIME(3) NULL,
    ADD COLUMN `trialUsedAt` DATETIME(3) NULL,
    ADD COLUMN `cvChecksMonth` VARCHAR(7) NULL,
    ADD COLUMN `cvChecksUsed` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `onboardingStep` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `timezone` VARCHAR(40) NOT NULL DEFAULT 'Europe/Lisbon',
    ADD COLUMN `creditMonths` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `waitlistAt` DATETIME(3) NULL;

CREATE UNIQUE INDEX `AcademyLearner_stripeCustomerId_key` ON `AcademyLearner`(`stripeCustomerId`);
CREATE UNIQUE INDEX `AcademyLearner_stripeSubId_key` ON `AcademyLearner`(`stripeSubId`);
CREATE INDEX `AcademyLearner_plan_idx` ON `AcademyLearner`(`plan`);
