-- Codex provider, QA round 4 (2026-12-08) · additive.
-- M2: the CV-AI consent just withdrawn, so "Desfazer" can put back exactly that one (once).
ALTER TABLE `AcademyLearner` ADD COLUMN `cvAiConsentPrevAt` DATETIME(3) NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `cvAiConsentPrevVersion` VARCHAR(16) NULL;
-- L2: the item was claimed by a provider-aware worker (the claim sent providers); only then a lost lease is a free retry.
ALTER TABLE `JobPrep` ADD COLUMN `providerAware` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `AiCvRequest` ADD COLUMN `providerAware` BOOLEAN NOT NULL DEFAULT false;
-- L3: when the current claim started (paid usage since then makes a "free" failure count).
ALTER TABLE `JobPrep` ADD COLUMN `claimedAt` DATETIME(3) NULL;
