-- APP-555 fix round 2 (mirror of prisma/migrations/20261202230000_founder_launch_r2). Additive.
ALTER TABLE "ProWaitlist" ADD COLUMN IF NOT EXISTS "bonusRemovedAt" TIMESTAMPTZ(3);
