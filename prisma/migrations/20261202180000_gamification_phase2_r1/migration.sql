-- APP-554 phase 2 fix round 1 · league XP per ledger row and per day (F2-I1), mid-week leave kept for the close (F2-I2). Additive.
ALTER TABLE `ProGameEvent` ADD COLUMN `leagueXp` INTEGER NOT NULL DEFAULT 0;
ALTER TABLE `ProGameDaily` ADD COLUMN `leagueXp` INTEGER NOT NULL DEFAULT 0;
ALTER TABLE `ProLeagueMember` ADD COLUMN `leftAt` DATETIME(3) NULL;
