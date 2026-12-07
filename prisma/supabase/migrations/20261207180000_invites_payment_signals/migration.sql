-- Invites round 2 (mirror of prisma/migrations/20261207180000_invites_payment_signals). Additive.
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "cardHash" VARCHAR(64);
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "customerHash" VARCHAR(64);
