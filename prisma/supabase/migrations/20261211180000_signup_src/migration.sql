-- Funnel audit (2026-12-11), mirror of prisma/migrations/20261211180000_signup_src. Additive.
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "signupSrc" VARCHAR(24);
