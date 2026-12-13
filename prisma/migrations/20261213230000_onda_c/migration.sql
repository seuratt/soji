-- Onda C (2026-12-13) · additive. Last App visit (retention funnel) and subscription pause.
ALTER TABLE `AcademyLearner` ADD COLUMN `appLastSeenAt` DATETIME(3) NULL, ADD COLUMN `pausedUntil` DATETIME(3) NULL;
