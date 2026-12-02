-- APP-555 founders launch (mirror of prisma/migrations/20261202150000_founder_launch). Additive.
ALTER TABLE "ProWaitlist" ADD COLUMN IF NOT EXISTS "confirmedBy" VARCHAR(16);
ALTER TABLE "ProWaitlist" ADD COLUMN IF NOT EXISTS "bonusAppliedAt" TIMESTAMPTZ(3);
