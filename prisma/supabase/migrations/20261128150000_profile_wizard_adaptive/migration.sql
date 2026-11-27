-- APP-546 · adaptive profile wizard: goals (several) + principal, kinds of work + principal, free-text titles, sectors; progress as a step id.
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "goals" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "goalMain" VARCHAR(20);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "workTypes" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "workTypeMain" VARCHAR(16);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "targetTitles" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "sectorsSeek" JSONB;
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "sectorsAvoid" JSONB;
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "wizardAt" VARCHAR(24);
