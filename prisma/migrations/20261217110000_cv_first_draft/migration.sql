-- CV-first wizard with a confirmation link (Pedro 2026-12-17): the wizard's draft (profile read from the CV, answers,
-- jobs; never the CV file) kept 7 days with the pending account, imported when the link is opened on any device. Additive.
CREATE TABLE `CvFirstDraft` (
  `id` VARCHAR(191) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `draft` JSON NOT NULL,
  `deviceHash` VARCHAR(64) NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `CvFirstDraft_email_key`(`email`),
  INDEX `CvFirstDraft_expiresAt_idx`(`expiresAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
