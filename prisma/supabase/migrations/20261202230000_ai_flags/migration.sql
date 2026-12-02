-- APP-557/558 (mirror of prisma/migrations/20261202230000_ai_flags). Additive.
ALTER TABLE "JobPrep" ADD COLUMN IF NOT EXISTS "confirmedFlags" JSONB;
ALTER TABLE "CvVersion" ADD COLUMN IF NOT EXISTS "confirmedFlags" JSONB;
