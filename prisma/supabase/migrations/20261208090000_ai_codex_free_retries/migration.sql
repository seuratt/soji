-- Codex provider (2026-12-08), mirror of prisma/migrations/20261208090000_ai_codex_free_retries. Additive.
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "freeRetries" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AiCvRequest" ADD COLUMN IF NOT EXISTS "freeRetries" INTEGER NOT NULL DEFAULT 0;
