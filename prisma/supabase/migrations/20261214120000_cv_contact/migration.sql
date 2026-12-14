-- CV Studio (2026-12-14), mirror of prisma/migrations/20261214120000_cv_contact. Additive.
ALTER TABLE "CvVersion" ADD COLUMN IF NOT EXISTS "contact" JSONB;
ALTER TABLE "CvVersion" ADD COLUMN IF NOT EXISTS "accent" VARCHAR(16);
