-- APP-555 r3 (mirror of prisma/migrations/20261203090000_founder_launch_r3). Additive.
ALTER TABLE "ProWaitlist" ADD COLUMN IF NOT EXISTS "bonusStartsAt" TIMESTAMPTZ(3);
ALTER TABLE "ProWaitlist" ADD COLUMN IF NOT EXISTS "bonusEndsAt" TIMESTAMPTZ(3);
ALTER TABLE "ProWaitlist" ADD COLUMN IF NOT EXISTS "bonusRemovalTarget" TIMESTAMPTZ(3);
