-- APP-556 fix round 3 (mirror of prisma/migrations/20261202200500_ai_worker_r3). Additive.
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "redactions" INTEGER;
ALTER TABLE "AiCvRequest" ADD COLUMN IF NOT EXISTS "redactions" INTEGER;
