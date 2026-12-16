-- CV-first wizard (2026-12-16): the AI message offered before an account. Additive.
CREATE TABLE `GuestOffer` (
  `id` VARCHAR(191) NOT NULL,
  `jobPrepId` VARCHAR(40) NULL,
  `jobRef` VARCHAR(200) NOT NULL,
  `deviceHash` VARCHAR(64) NOT NULL,
  `ipHash` VARCHAR(64) NOT NULL,
  `claimedBy` VARCHAR(40) NULL,
  `claimedAt` DATETIME(3) NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `GuestOffer_deviceHash_idx`(`deviceHash`),
  INDEX `GuestOffer_ipHash_createdAt_idx`(`ipHash`, `createdAt`),
  INDEX `GuestOffer_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
