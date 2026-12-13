-- Onda C (2026-12-13), mirror of prisma/migrations/20261213230000_onda_c. Additive.
ALTER TABLE "AcademyLearner" ADD COLUMN IF NOT EXISTS "appLastSeenAt" TIMESTAMPTZ(3), ADD COLUMN IF NOT EXISTS "pausedUntil" TIMESTAMPTZ(3);
