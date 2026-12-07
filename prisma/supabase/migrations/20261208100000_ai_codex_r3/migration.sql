-- Codex provider, QA round 2 (2026-12-08), mirror of prisma/migrations/20261208100000_ai_codex_r3. Additive.
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "cvAiConsentVersion" VARCHAR(16);
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "jobPrepConsentPrevAt" TIMESTAMPTZ(3);
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "jobPrepConsentPrevVersion" VARCHAR(16);
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "retryAfter" TIMESTAMPTZ(3);
ALTER TABLE "AiCvRequest" ADD COLUMN IF NOT EXISTS "retryAfter" TIMESTAMPTZ(3);
