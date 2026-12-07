-- Codex provider, QA round 4 (2026-12-08), mirror of prisma/migrations/20261208110000_ai_codex_r4. Additive.
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "cvAiConsentPrevAt" TIMESTAMPTZ(3);
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "cvAiConsentPrevVersion" VARCHAR(16);
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "providerAware" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AiCvRequest" ADD COLUMN IF NOT EXISTS "providerAware" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "claimedAt" TIMESTAMPTZ(3);
