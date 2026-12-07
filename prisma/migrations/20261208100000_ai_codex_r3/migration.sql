-- Codex provider, QA round 2 (2026-12-08) · additive.
-- CV AI consent version (Pedro decision 1: the new text names Anthropic and OpenAI; null = the older text, Claude only).
ALTER TABLE `AcademyLearner` ADD COLUMN `cvAiConsentVersion` VARCHAR(16) NULL;
-- R2-i1: the job-prep consent just withdrawn, so "Desfazer" can put back exactly that one.
ALTER TABLE `AcademyLearner` ADD COLUMN `jobPrepConsentPrevAt` DATETIME(3) NULL;
ALTER TABLE `AcademyLearner` ADD COLUMN `jobPrepConsentPrevVersion` VARCHAR(16) NULL;
-- R2-m1: after a free return an item is not claimed again before this time.
ALTER TABLE `JobPrep` ADD COLUMN `retryAfter` DATETIME(3) NULL;
ALTER TABLE `AiCvRequest` ADD COLUMN `retryAfter` DATETIME(3) NULL;
