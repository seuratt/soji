-- APP-555 fix round 1 (mirror of prisma/migrations/20261202200000_founder_launch_r1). Additive.
ALTER TABLE "ProWaitlist" ADD COLUMN IF NOT EXISTS "bonusPaidUntil" TIMESTAMPTZ(3);
ALTER TABLE "ProWaitlist" ADD COLUMN IF NOT EXISTS "listOptOutAt" TIMESTAMPTZ(3);
