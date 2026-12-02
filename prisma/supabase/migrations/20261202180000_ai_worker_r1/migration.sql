-- APP-556 fix round 1 (mirror of prisma/migrations/20261202180000_ai_worker_r1). Additive.
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "messageLocale" VARCHAR(5);
