-- APP-544 · profile wizard after sign-up: goal, start, experience, equipment; wizard progress 0..10.
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "goal" VARCHAR(20);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "startWhen" VARCHAR(12);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "experience" VARCHAR(12);
ALTER TABLE "ProProfile" ADD COLUMN IF NOT EXISTS "equipment" JSONB;
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "wizardStep" INTEGER NOT NULL DEFAULT 0;
