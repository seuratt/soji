-- Avi agent (Pedro 2026-12-17, SPEC_AVI_AGENTE): followed companies, found jobs, web searches, weekly-search preference. Additive.
CREATE TABLE `AviFollow` (
  `id` VARCHAR(191) NOT NULL,
  `accountId` VARCHAR(191) NOT NULL,
  `ats` VARCHAR(16) NOT NULL,
  `board` VARCHAR(160) NOT NULL,
  `company` VARCHAR(160) NOT NULL,
  `knownIds` JSON NOT NULL,
  `lastCheckedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `AviFollow_accountId_ats_board_key`(`accountId`, `ats`, `board`),
  INDEX `AviFollow_lastCheckedAt_idx`(`lastCheckedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AviFind` (
  `id` VARCHAR(191) NOT NULL,
  `accountId` VARCHAR(191) NOT NULL,
  `origin` VARCHAR(8) NOT NULL,
  `searchId` VARCHAR(191) NULL,
  `jobRef` VARCHAR(220) NOT NULL,
  `title` VARCHAR(300) NOT NULL,
  `company` VARCHAR(160) NOT NULL,
  `url` VARCHAR(1000) NOT NULL,
  `why` VARCHAR(300) NULL,
  `level` VARCHAR(8) NULL,
  `seenAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `AviFind_accountId_jobRef_key`(`accountId`, `jobRef`),
  INDEX `AviFind_accountId_createdAt_idx`(`accountId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AviSearch` (
  `id` VARCHAR(191) NOT NULL,
  `accountId` VARCHAR(191) NOT NULL,
  `status` VARCHAR(10) NOT NULL DEFAULT 'QUEUED',
  `weekly` BOOLEAN NOT NULL DEFAULT false,
  `step` INTEGER NOT NULL DEFAULT 0,
  `steps` INTEGER NOT NULL DEFAULT 4,
  `found` INTEGER NOT NULL DEFAULT 0,
  `good` INTEGER NOT NULL DEFAULT 0,
  `reason` VARCHAR(40) NULL,
  `claimedAt` DATETIME(3) NULL,
  `finishedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `AviSearch_status_createdAt_idx`(`status`, `createdAt`),
  INDEX `AviSearch_accountId_createdAt_idx`(`accountId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AviPrefs` (
  `accountId` VARCHAR(191) NOT NULL,
  `weeklySearch` BOOLEAN NOT NULL DEFAULT false,
  `nextSearchAt` DATETIME(3) NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `AviPrefs_weeklySearch_nextSearchAt_idx`(`weeklySearch`, `nextSearchAt`),
  PRIMARY KEY (`accountId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
