-- Invites round 3 (mirror of prisma/migrations/20261207200000_invites_email_hash). Additive.
ALTER TABLE "ProReferral" ADD COLUMN IF NOT EXISTS "emailHash" VARCHAR(64);
