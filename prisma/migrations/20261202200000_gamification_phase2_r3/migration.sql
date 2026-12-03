-- APP-554 phase 2 fix round 3 · flow-opened application marker (manual allowance) and retry-safe renewal target. Additive.
ALTER TABLE `ProGameEvent` ADD COLUMN `viaFlow` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `ProReferral` ADD COLUMN `renewalTargetAt` DATETIME(3) NULL;
