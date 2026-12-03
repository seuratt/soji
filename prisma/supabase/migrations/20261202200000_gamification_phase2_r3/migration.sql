-- APP-554 phase 2 fix round 3 (mirror of prisma/migrations/20261202200000_gamification_phase2_r3). Additive.
ALTER TABLE "ProGameEvent" ADD COLUMN IF NOT EXISTS "viaFlow" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "renewalTargetAt" TIMESTAMPTZ(3);
