-- Codex provider (2026-12-08) · additive: technical failures (Codex timeout, expired login, missing binary, worker crash)
-- go back to the queue without using one of the person's 3 attempts; this counts them, so the free retries stay bounded.
ALTER TABLE `JobPrep` ADD COLUMN `freeRetries` INTEGER NOT NULL DEFAULT 0;
ALTER TABLE `AiCvRequest` ADD COLUMN `freeRetries` INTEGER NOT NULL DEFAULT 0;
